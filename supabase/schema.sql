-- =============================================================================
-- Ricette — Supabase PostgreSQL Schema, Indexes, RLS & Private Photo Storage
-- =============================================================================
-- Run this idempotent script in the Supabase Dashboard -> SQL Editor.
-- Designed for strict per-user isolation today, while keeping the schema and
-- RLS predicates cleanly extensible for shared recipes / groups in the future.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Extensions
-- -----------------------------------------------------------------------------
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- -----------------------------------------------------------------------------
-- 2. Helper Trigger Functions
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create or replace function public.normalize_ingredient_base_name()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.base_name = lower(btrim(regexp_replace(new.base_name, '\s+', ' ', 'g')));
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3. Core Tables
-- -----------------------------------------------------------------------------
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) > 0),
  description text,
  servings numeric(6,2) check (servings is null or servings > 0),
  prep_time_minutes integer check (prep_time_minutes is null or prep_time_minutes >= 0),
  cook_time_minutes integer check (cook_time_minutes is null or cook_time_minutes >= 0),
  instructions jsonb not null default '[]'::jsonb check (jsonb_typeof(instructions) = 'array'),
  notes text,
  external_links jsonb not null default '[]'::jsonb check (jsonb_typeof(external_links) = 'array'),
  photo_path text,
  source_language text check (source_language is null or char_length(source_language) between 2 and 10),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  is_favorite boolean not null default false
);

alter table public.recipes
  add column if not exists is_favorite boolean not null default false;

comment on table public.recipes is 'User-owned recipes with structured instructions (cooking mode ready), servings (portion scaling ready), external links, and private photo paths.';
comment on column public.recipes.instructions is 'Ordered JSON array of step strings, ready for interactive cooking-mode checklists.';
comment on column public.recipes.external_links is 'JSON array of { "label": string, "url": string } objects.';
comment on column public.recipes.photo_path is 'Object path inside the private recipe-photos Storage bucket (e.g. <user_id>/<recipe_id>.webp).';
comment on column public.recipes.is_favorite is 'User favorite flag for quick filtering.';

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  base_name text not null check (char_length(btrim(base_name)) > 0),
  detail text,
  quantity numeric(10,3) check (quantity is null or quantity > 0),
  unit text,
  category text,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

comment on table public.recipe_ingredients is 'Normalized structured ingredients linked to recipes for fast ingredient search and portion scaling.';
comment on column public.recipe_ingredients.base_name is 'Normalized lowercase singular ingredient name used for search (e.g. "tomato", "pomodoro").';
comment on column public.recipe_ingredients.detail is 'Preparation, cut, or variety details (e.g. "crushed", "diced", "San Marzano").';
comment on column public.recipe_ingredients.quantity is 'Nullable numeric quantity (NULL for "to taste" / "q.b.").';

create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) > 0),
  description text,
  color text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.groups is 'User-defined recipe collections/groups (e.g. "Grandma''s Recipes", "TikTok", "Mine").';

create table if not exists public.recipe_groups (
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (recipe_id, group_id)
);

comment on table public.recipe_groups is 'Many-to-many join table assigning recipes to one or more groups.';

-- -----------------------------------------------------------------------------
-- 4. Triggers
-- -----------------------------------------------------------------------------
drop trigger if exists recipes_set_updated_at on public.recipes;
create trigger recipes_set_updated_at
  before update on public.recipes
  for each row
  execute function public.set_updated_at();

drop trigger if exists groups_set_updated_at on public.groups;
create trigger groups_set_updated_at
  before update on public.groups
  for each row
  execute function public.set_updated_at();

drop trigger if exists recipe_ingredients_normalize_base_name on public.recipe_ingredients;
create trigger recipe_ingredients_normalize_base_name
  before insert or update on public.recipe_ingredients
  for each row
  execute function public.normalize_ingredient_base_name();

-- -----------------------------------------------------------------------------
-- 5. Performance Indexes (Title, Multi-Ingredient Search, Group Filtering)
-- -----------------------------------------------------------------------------
create index if not exists idx_recipes_user_updated
  on public.recipes (user_id, updated_at desc);

create index if not exists idx_recipes_user_favorite
  on public.recipes (user_id, updated_at desc)
  where is_favorite = true;

create index if not exists idx_recipes_title_trgm
  on public.recipes using gin (lower(title) gin_trgm_ops);

create index if not exists idx_recipe_ingredients_recipe_order
  on public.recipe_ingredients (recipe_id, sort_order);

create index if not exists idx_recipe_ingredients_base_name
  on public.recipe_ingredients (base_name, recipe_id);

create index if not exists idx_recipe_ingredients_base_name_trgm
  on public.recipe_ingredients using gin (base_name gin_trgm_ops);

create index if not exists idx_recipe_ingredients_category
  on public.recipe_ingredients (category)
  where category is not null;

create index if not exists idx_groups_user_id
  on public.groups (user_id);

create unique index if not exists uidx_groups_user_lower_name
  on public.groups (user_id, lower(btrim(name)));

create index if not exists idx_recipe_groups_group_id
  on public.recipe_groups (group_id, recipe_id);

-- -----------------------------------------------------------------------------
-- 6. Strict Row Level Security (RLS)
-- -----------------------------------------------------------------------------
-- Note on future sharing:
-- To support friend sharing or shared groups later without breaking existing rows:
--   1. Add `public.recipe_shares (recipe_id, shared_with_user_id, permission)`
--      and/or `public.group_members (group_id, user_id, role)`.
--   2. Extend the SELECT policies below with an `OR exists (...)` check against
--      those tables while keeping INSERT/UPDATE/DELETE owner-only (or role-gated).

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.groups enable row level security;
alter table public.recipe_groups enable row level security;

-- recipes policies
drop policy if exists "recipes_select_own" on public.recipes;
create policy "recipes_select_own"
  on public.recipes
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "recipes_insert_own" on public.recipes;
create policy "recipes_insert_own"
  on public.recipes
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "recipes_update_own" on public.recipes;
create policy "recipes_update_own"
  on public.recipes
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "recipes_delete_own" on public.recipes;
create policy "recipes_delete_own"
  on public.recipes
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- recipe_ingredients policies (ownership enforced via parent recipe)
drop policy if exists "recipe_ingredients_select_own" on public.recipe_ingredients;
create policy "recipe_ingredients_select_own"
  on public.recipe_ingredients
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "recipe_ingredients_insert_own" on public.recipe_ingredients;
create policy "recipe_ingredients_insert_own"
  on public.recipe_ingredients
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "recipe_ingredients_update_own" on public.recipe_ingredients;
create policy "recipe_ingredients_update_own"
  on public.recipe_ingredients
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.user_id = (select auth.uid())
    )
  );

drop policy if exists "recipe_ingredients_delete_own" on public.recipe_ingredients;
create policy "recipe_ingredients_delete_own"
  on public.recipe_ingredients
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_ingredients.recipe_id
        and r.user_id = (select auth.uid())
    )
  );

-- groups policies
drop policy if exists "groups_select_own" on public.groups;
create policy "groups_select_own"
  on public.groups
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "groups_insert_own" on public.groups;
create policy "groups_insert_own"
  on public.groups
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "groups_update_own" on public.groups;
create policy "groups_update_own"
  on public.groups
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "groups_delete_own" on public.groups;
create policy "groups_delete_own"
  on public.groups
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- recipe_groups policies (both recipe AND group must belong to current user)
drop policy if exists "recipe_groups_select_own" on public.recipe_groups;
create policy "recipe_groups_select_own"
  on public.recipe_groups
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_groups.recipe_id
        and r.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.groups g
      where g.id = recipe_groups.group_id
        and g.user_id = (select auth.uid())
    )
  );

drop policy if exists "recipe_groups_insert_own" on public.recipe_groups;
create policy "recipe_groups_insert_own"
  on public.recipe_groups
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_groups.recipe_id
        and r.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.groups g
      where g.id = recipe_groups.group_id
        and g.user_id = (select auth.uid())
    )
  );

drop policy if exists "recipe_groups_delete_own" on public.recipe_groups;
create policy "recipe_groups_delete_own"
  on public.recipe_groups
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.recipes r
      where r.id = recipe_groups.recipe_id
        and r.user_id = (select auth.uid())
    )
    and exists (
      select 1
      from public.groups g
      where g.id = recipe_groups.group_id
        and g.user_id = (select auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- 7. Multi-Ingredient ("What's in My Fridge") Search RPC
-- -----------------------------------------------------------------------------
-- Declared SECURITY INVOKER so all RLS policies on recipes & recipe_ingredients
-- are enforced automatically for the calling user.
create or replace function public.search_recipes_by_ingredients(
  ingredient_names text[],
  match_all boolean default true
)
returns setof public.recipes
language sql
stable
security invoker
set search_path = ''
as $$
  with normalized_terms as (
    select distinct
      lower(btrim(regexp_replace(term, '\s+', ' ', 'g'))) as term
    from unnest(coalesce(ingredient_names, array[]::text[])) as term
    where btrim(term) <> ''
  ),
  term_count as (
    select count(*)::integer as total from normalized_terms
  ),
  matched_recipes as (
    select
      r.id as matched_recipe_id,
      count(distinct nt.term)::integer as matched_count
    from public.recipes r
    join public.recipe_ingredients ri
      on ri.recipe_id = r.id
    join normalized_terms nt
      on ri.base_name = nt.term
      or ri.base_name ilike (
        '%' || replace(replace(replace(nt.term, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      ) escape '\'
    group by r.id
  )
  select r.*
  from public.recipes r
  join matched_recipes mr on mr.matched_recipe_id = r.id
  cross join term_count
  where term_count.total > 0
    and (not match_all or mr.matched_count = term_count.total)
  order by mr.matched_count desc, r.updated_at desc;
$$;

revoke all on function public.search_recipes_by_ingredients(text[], boolean) from public;
grant execute on function public.search_recipes_by_ingredients(text[], boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- 8. Private Photo Storage Bucket (`recipe-photos`) & Storage RLS
-- -----------------------------------------------------------------------------
-- Files are stored at `<user_id>/<recipe_id>.webp` (max 512 KB, target ~150 KB).
-- Private bucket ensures photos are accessible only to the owning user via
-- signed URLs or authenticated downloads, ready for friend sharing later.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'recipe-photos',
  'recipe-photos',
  false,
  524288,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "recipe_photos_select_own" on storage.objects;
create policy "recipe_photos_select_own"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "recipe_photos_insert_own" on storage.objects;
create policy "recipe_photos_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "recipe_photos_update_own" on storage.objects;
create policy "recipe_photos_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "recipe_photos_delete_own" on storage.objects;
create policy "recipe_photos_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'recipe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- -----------------------------------------------------------------------------
-- 9. Read-Only Sharing with Friends (`share_links`, RPC & Storage Policy)
-- -----------------------------------------------------------------------------
create table if not exists public.share_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  resource_type text not null check (resource_type in ('recipe', 'group')),
  recipe_id uuid references public.recipes(id) on delete cascade,
  group_id uuid references public.groups(id) on delete cascade,
  allow_copy boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz,
  constraint share_links_target_check check (
    (resource_type = 'recipe' and recipe_id is not null and group_id is null)
    or (resource_type = 'group' and group_id is not null and recipe_id is null)
  )
);

comment on table public.share_links is 'Owner-managed tokenized share links for read-only recipe or collection sharing with friends.';

create unique index if not exists uidx_share_links_recipe
  on public.share_links (recipe_id)
  where recipe_id is not null;

create unique index if not exists uidx_share_links_group
  on public.share_links (group_id)
  where group_id is not null;

create index if not exists idx_share_links_token
  on public.share_links (token);

create index if not exists idx_share_links_user_id
  on public.share_links (user_id);

alter table public.share_links enable row level security;

drop policy if exists "share_links_select_own" on public.share_links;
create policy "share_links_select_own"
  on public.share_links
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "share_links_insert_own" on public.share_links;
create policy "share_links_insert_own"
  on public.share_links
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and (
      (
        resource_type = 'recipe'
        and exists (
          select 1
          from public.recipes r
          where r.id = share_links.recipe_id
            and r.user_id = (select auth.uid())
        )
      )
      or (
        resource_type = 'group'
        and exists (
          select 1
          from public.groups g
          where g.id = share_links.group_id
            and g.user_id = (select auth.uid())
        )
      )
    )
  );

drop policy if exists "share_links_update_own" on public.share_links;
create policy "share_links_update_own"
  on public.share_links
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (
      (
        resource_type = 'recipe'
        and exists (
          select 1
          from public.recipes r
          where r.id = share_links.recipe_id
            and r.user_id = (select auth.uid())
        )
      )
      or (
        resource_type = 'group'
        and exists (
          select 1
          from public.groups g
          where g.id = share_links.group_id
            and g.user_id = (select auth.uid())
        )
      )
    )
  );

drop policy if exists "share_links_delete_own" on public.share_links;
create policy "share_links_delete_own"
  on public.share_links
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.get_shared_resource(share_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_link public.share_links%rowtype;
  v_recipe jsonb;
  v_group jsonb;
  v_recipes jsonb;
begin
  select *
  into v_link
  from public.share_links sl
  where sl.token = btrim(coalesce(share_token, ''))
    and (sl.expires_at is null or sl.expires_at > timezone('utc', now()))
  limit 1;

  if not found then
    return null;
  end if;

  if v_link.resource_type = 'recipe' then
    select jsonb_build_object(
      'id', r.id,
      'title', r.title,
      'description', r.description,
      'servings', r.servings,
      'prep_time_minutes', r.prep_time_minutes,
      'cook_time_minutes', r.cook_time_minutes,
      'instructions', r.instructions,
      'notes', r.notes,
      'external_links', r.external_links,
      'photo_path', r.photo_path,
      'source_language', r.source_language,
      'created_at', r.created_at,
      'updated_at', r.updated_at,
      'ingredients', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', ri.id,
              'recipe_id', ri.recipe_id,
              'base_name', ri.base_name,
              'detail', ri.detail,
              'quantity', ri.quantity,
              'unit', ri.unit,
              'category', ri.category,
              'sort_order', ri.sort_order,
              'created_at', ri.created_at
            )
            order by ri.sort_order asc
          )
          from public.recipe_ingredients ri
          where ri.recipe_id = r.id
        ),
        '[]'::jsonb
      ),
      'groups', coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'id', g.id,
              'name', g.name,
              'description', g.description,
              'color', g.color
            )
            order by g.name asc
          )
          from public.recipe_groups rg
          join public.groups g on g.id = rg.group_id
          where rg.recipe_id = r.id
        ),
        '[]'::jsonb
      )
    )
    into v_recipe
    from public.recipes r
    where r.id = v_link.recipe_id;

    if v_recipe is null then
      return null;
    end if;

    return jsonb_build_object(
      'resource_type', 'recipe',
      'allow_copy', v_link.allow_copy,
      'created_at', v_link.created_at,
      'recipe', v_recipe
    );
  elsif v_link.resource_type = 'group' then
    select jsonb_build_object(
      'id', g.id,
      'name', g.name,
      'description', g.description,
      'color', g.color
    )
    into v_group
    from public.groups g
    where g.id = v_link.group_id;

    if v_group is null then
      return null;
    end if;

    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', r.id,
          'title', r.title,
          'description', r.description,
          'servings', r.servings,
          'prep_time_minutes', r.prep_time_minutes,
          'cook_time_minutes', r.cook_time_minutes,
          'instructions', r.instructions,
          'notes', r.notes,
          'external_links', r.external_links,
          'photo_path', r.photo_path,
          'source_language', r.source_language,
          'created_at', r.created_at,
          'updated_at', r.updated_at,
          'ingredients', coalesce(
            (
              select jsonb_agg(
                jsonb_build_object(
                  'id', ri.id,
                  'recipe_id', ri.recipe_id,
                  'base_name', ri.base_name,
                  'detail', ri.detail,
                  'quantity', ri.quantity,
                  'unit', ri.unit,
                  'category', ri.category,
                  'sort_order', ri.sort_order,
                  'created_at', ri.created_at
                )
                order by ri.sort_order asc
              )
              from public.recipe_ingredients ri
              where ri.recipe_id = r.id
            ),
            '[]'::jsonb
          ),
          'groups', jsonb_build_array(v_group)
        )
        order by r.updated_at desc
      ),
      '[]'::jsonb
    )
    into v_recipes
    from public.recipe_groups rg
    join public.recipes r on r.id = rg.recipe_id
    where rg.group_id = v_link.group_id;

    return jsonb_build_object(
      'resource_type', 'group',
      'allow_copy', v_link.allow_copy,
      'created_at', v_link.created_at,
      'group', v_group,
      'recipes', v_recipes
    );
  end if;

  return null;
end;
$$;

revoke all on function public.get_shared_resource(text) from public;
grant execute on function public.get_shared_resource(text) to anon, authenticated;

create or replace function public.is_recipe_photo_shared(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.recipes r
    where r.photo_path = object_name
      and (
        exists (
          select 1
          from public.share_links sl
          where sl.resource_type = 'recipe'
            and sl.recipe_id = r.id
            and (sl.expires_at is null or sl.expires_at > timezone('utc', now()))
        )
        or exists (
          select 1
          from public.recipe_groups rg
          join public.share_links sl
            on sl.resource_type = 'group'
           and sl.group_id = rg.group_id
          where rg.recipe_id = r.id
            and (sl.expires_at is null or sl.expires_at > timezone('utc', now()))
        )
      )
  );
$$;

revoke all on function public.is_recipe_photo_shared(text) from public;
grant execute on function public.is_recipe_photo_shared(text) to anon, authenticated;

drop policy if exists "recipe_photos_select_shared" on storage.objects;
create policy "recipe_photos_select_shared"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'recipe-photos'
    and public.is_recipe_photo_shared(name)
  );
