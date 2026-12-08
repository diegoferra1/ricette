# Ricette

Personal & friends **Recipe Manager PWA** backed by Supabase (PostgreSQL, Auth, and private Storage), designed to stay completely free-tier friendly and safe to host in a public GitHub repository.

## Features Implemented (Phase 1 & Phase 2)

- **Multi-Device Cloud Sync & Auth (`AuthContext`, `AuthView`):**
  - Email/password sign-in and account registration via Supabase Auth (ready to extend with Google or Magic Link providers in Supabase).
  - Strict Row Level Security (RLS) on all tables (`recipes`, `recipe_ingredients`, `groups`, `recipe_groups`) and private Storage (`recipe-photos`).
  - Built-in **Local Demo Mode** (`localStorage`-backed with bilingual sample recipes) so you can test the entire app immediately even before configuring `.env.local`.
- **Recipe & Many-to-Many Group CRUD (`supabaseStore.ts`, `RecipeForm`, `GroupsManagerModal`):**
  - Create, view, edit, and delete recipes with structured ingredients, ordered preparation steps, servings, prep/cook times, notes, and source language.
  - Organize recipes into multiple color-coded groups/collections (e.g. *Grandma's Recipes*, *TikTok*, *Weeknight*). Deleting a group keeps all recipes safe.
- **Structured Ingredients & "What's in My Fridge" Search (`SearchFilterBar`, `recipeFilters.ts`):**
  - Ingredients store normalized lowercase singular `base_name`, `detail`, nullable `quantity` (for `"q.b."` / `"to taste"`), `unit`, and `category`.
  - Filter by title/keyword, group pill, and one or more pantry/fridge ingredients with autocomplete chips and **Match ALL / Match ANY** toggle.
- **Zero-Cost BYO-LLM Import (`aiImport.ts`, `AiImportModal`, `BulkImportReview`):**
  - Supports both **Single Recipe Mode** and **Bulk Import (Multi) Mode** (send multiple recipe photos/texts across messages, say `DONE` / `FINITO` to generate `{ "mode": "multi", "recipes": [...] }`).
  - **Copy AI Prompt** copies standardized bilingual (**Italian & English**) prompts for ChatGPT, Gemini, or Claude with clipboard fallback.
  - **Import from AI JSON** uses a tolerant Zod parser (strips markdown fences, surrounding prose, comments, and trailing commas; normalizes `base_name`, fractions, decimal commas, and `q.b.`) and opens either the pre-filled form or the **Bulk Import Review Queue** (bulk group tagging, per-recipe edit & WebP photo upload, inline error repair, and sequential batch save).
- **Compressed Photo Uploads (`imageCompression.ts`, `photoStorage.ts`):**
  - Client-side compression via `browser-image-compression` (resizes to max 1080px, WebP format, targets ~150 KB, strictly within the 512 KB Storage cap) before uploading to the private `recipe-photos` bucket (`<user_id>/<recipe_id>.webp`) and rendering via cached signed URLs.
- **External Links & Backup Export (`externalLinks.ts`, `backupExport.ts`):**
  - Attach multiple `{ label, url }` links per recipe with automatic host label detection (TikTok, Instagram, YouTube, GialloZafferano, blogs) and strict `http://`/`https://` validation.
  - One-click **Export JSON** downloads a full `schema_version: 1` backup (`ricette-backup-YYYY-MM-DD.json`) of all groups and recipes.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, `vite-plugin-pwa`, `lucide-react`
- **Backend:** Supabase (`@supabase/supabase-js`, PostgreSQL, Auth, Private Storage)
- **Validation & Media:** `zod`, `browser-image-compression`
- **Testing & Linting:** `vitest`, `oxlint`

---

## Project Structure

```text
├── .env.example                    # Safe template for VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
├── .gitignore                      # Excludes .env*, build outputs, node_modules
├── index.html                      # App shell, fonts, PWA icons
├── public/                         # PWA icons (icon.svg, pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png)
├── supabase/
│   └── schema.sql                  # Full PostgreSQL schema, indexes, RLS policies, search RPC & Storage policies
├── src/
│   ├── components/
│   │   ├── AiImportModal.tsx       # Single & Bulk Copy AI Prompt + tolerant JSON import
│   │   ├── AuthView.tsx            # Supabase Email/Password sign-in & Local Demo Mode entry
│   │   ├── BrandLogo.tsx           # Inline terracotta recipe book SVG mark
│   │   ├── BulkImportReview.tsx    # Multi-import review queue, bulk group assignment & per-item editing
│   │   ├── GroupsManagerModal.tsx  # Create, edit, color-code, and delete groups
│   │   ├── Header.tsx              # Navigation, Import AI, New Recipe, Export JSON, Sign Out
│   │   ├── RecipeCard.tsx          # Library recipe card with photo/editorial cover & matched ingredient pills
│   │   ├── RecipeDetail.tsx        # Cookbook detail view with clickable ingredients & links
│   │   ├── RecipeForm.tsx          # Create/Edit form with WebP photo compression & AI pre-fill
│   │   └── SearchFilterBar.tsx     # Search input, group filters, and multi-ingredient fridge chips
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Supabase Auth session & demo mode provider
│   │   └── authContextValue.ts
│   ├── hooks/
│   │   └── useAuth.ts
│   ├── lib/
│   │   ├── aiImport.ts             # Bilingual single & bulk AI prompts, Zod schemas, tolerant JSON parser
│   │   ├── backupExport.ts         # Full JSON backup generator & downloader
│   │   ├── clipboard.ts            # Clipboard copy helper with execCommand fallback
│   │   ├── dataStore.ts            # Shared DataStore interface
│   │   ├── externalLinks.ts        # Link host label inference & URL validation
│   │   ├── imageCompression.ts     # Client-side WebP/1080px/~150KB compression
│   │   ├── localDemoStore.ts       # localStorage demo store with bilingual samples
│   │   ├── photoStorage.ts         # Private Storage upload, cleanup & cached signed URLs
│   │   ├── recipeFilters.ts        # Title, group, and multi-ingredient filtering & suggestions
│   │   ├── supabase.ts             # Supabase client initialized from VITE_SUPABASE_* env vars
│   │   └── supabaseStore.ts        # Live PostgreSQL + Storage DataStore implementation
│   ├── types/
│   │   └── recipe.ts               # Shared TypeScript domain models & filter types
│   ├── App.tsx                     # Root application state & views
│   ├── index.css                   # Tailwind CSS v4 entry & theme tokens
│   └── main.tsx                    # React mount + AuthProvider + PWA service worker registration
├── vite.config.ts                  # Vite, Tailwind, PWA manifest & configurable base path
└── vitest.config.ts                # Vitest configuration
```

---

## Supabase Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Apply the database & storage schema:**
   - Open **SQL Editor** in your Supabase Dashboard.
   - Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and run it.
   - This creates:
     - Tables: `public.recipes`, `public.recipe_ingredients`, `public.groups`, `public.recipe_groups`
     - Triggers for `updated_at` timestamps and lowercase `base_name` normalization
     - Indexes (`pg_trgm` + B-tree) for fast title and multi-ingredient search
     - Strict per-user RLS policies on all 4 tables
     - `public.search_recipes_by_ingredients(text[], boolean)` (`SECURITY INVOKER`)
     - Private `recipe-photos` Storage bucket (512 KB file size cap; `image/webp`, `image/jpeg`, `image/png`) with `<user_id>/*` RLS policies
3. **Configure Authentication:**
   - Go to **Authentication -> Providers** and ensure **Email** is enabled (you can optionally enable Google or Magic Link later).
   - Under **Authentication -> URL Configuration**, add your local dev URL (`http://localhost:5173`) and production URL to **Redirect URLs**.
4. **Copy your public API credentials:**
   - Go to **Project Settings -> API** (or **Data API** / **API Keys**).
   - Copy the **Project URL** (`VITE_SUPABASE_URL`) and the public **`anon` / publishable key** (`VITE_SUPABASE_ANON_KEY`).

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Optional: create your local env file (gitignored) to connect Supabase
cp .env.example .env.local
# Edit .env.local with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Start the Vite dev server
npm run dev
```

*(If `.env.local` is not created yet, the app opens with **Try Local Demo Mode** so you can explore and test everything locally.)*

### Verification Commands

```bash
npm test          # Run Vitest unit tests
npm run typecheck # Run TypeScript typechecking (tsc -b --noEmit)
npm run lint      # Run oxlint
npm run build     # Build production static bundle + PWA assets into dist/
npm run preview   # Preview the production build locally
```

---

## Static Deployment

The app compiles to a pure static bundle in `dist/`, compatible with any static host:

- **GitHub Pages (automated via `.github/workflows/deploy.yml`):**
  1. In GitHub **Settings -> Pages -> Build and deployment**, set **Source** to **GitHub Actions**.
  2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` under **Settings -> Secrets and variables -> Actions -> Variables** (or **Secrets**).
  3. Re-run **Actions -> Deploy Ricette to GitHub Pages -> Run workflow** (or push to `main`). The workflow sets `VITE_BASE_PATH=/ricette/` automatically and publishes to `https://diegoferra1.github.io/ricette/`.
  4. In Supabase **Authentication -> URL Configuration**, set **Site URL** and **Redirect URLs** to `https://diegoferra1.github.io/ricette/`.
- **Vercel / Cloudflare Pages:**
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

---

## Security & Public-Repo Hygiene

- **Never commit `.env` or `.env.local`** — both are excluded in `.gitignore`.
- **Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend code or `VITE_*` variables.** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are safe to expose in browser bundles.
- All database access and photo storage paths (`<user_id>/<filename>`) are enforced server-side by PostgreSQL **Row Level Security**.
