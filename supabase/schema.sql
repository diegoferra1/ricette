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
  updated_at timestamptz not null default timezone('utc', now())
);

comment on table public.recipes is 'User-owned recipes with structured instructions (cooking mode ready), servings (portion scaling ready), external links, and private photo paths.';
comment on column public.recipes.instructions is 'Ordered JSON array of step strings, ready for interactive cooking-mode checklists.';
comment on column public.recipes.external_links is 'JSON array of { "label": string, "url": string } objects.';
comment on column public.recipes.photo_path is 'Object path inside the private recipe-photos Storage bucket (e.g. <user_id>/<recipe_id>.webp).';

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
      r.*,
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
  select
    id,
    user_id,
    title,
    description,
    servings,
    prep_time_minutes,
    cook_time_minutes,
    instructions,
    notes,
    external_links,
    photo_path,
    source_language,
    created_at,
    updated_at
  from matched_recipes
  cross join term_count
  where term_count.total > 0
    and (not match_all or matched_count = term_count.total)
  order by matched_count desc, updated_at desc;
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
