# Ricette

Personal & friends **Recipe Manager PWA** backed by Supabase (PostgreSQL, Auth, and private Storage), designed to stay completely free-tier friendly and safe to host in a public GitHub repository.

## Features Implemented (Phase 1 – Phase 3)

- **Multi-Device Cloud Sync & Auth (`AuthContext`, `AuthView`):**
  - Email/password sign-in and account registration via Supabase Auth (with explicit subpath `emailRedirectTo` support and defensive URL normalization).
  - Strict Row Level Security (RLS) on all tables (`recipes`, `recipe_ingredients`, `groups`, `recipe_groups`, `share_links`) and private Storage (`recipe-photos`).
  - Built-in **Local Demo Mode** (`localStorage`-backed with bilingual sample recipes) so you can test every feature immediately even before configuring `.env.local`.
- **Recipe & Many-to-Many Group CRUD (`supabaseStore.ts`, `RecipeForm`, `GroupsManagerModal`):**
  - Create, view, edit, and delete recipes with structured ingredients, ordered preparation steps, servings, prep/cook times, notes, and source language.
  - Organize recipes into multiple color-coded groups/collections (e.g. *Grandma's Recipes*, *TikTok*, *Weeknight*). Deleting a group keeps all recipes safe.
- **Structured Ingredients & "What's in My Fridge" Search (`SearchFilterBar`, `recipeFilters.ts`):**
  - Ingredients store normalized lowercase singular `base_name`, `detail`, nullable `quantity` (for `"q.b."` / `"to taste"`), `unit`, and `category`.
  - Filter by title/keyword, group pill, and one or more pantry/fridge ingredients with autocomplete chips and **Match ALL / Match ANY** toggle.
- **Zero-Cost BYO-LLM Import (`aiImport.ts`, `AiImportModal`, `BulkImportReview`):**
  - Supports both **Single Recipe Mode** and **Bulk Import (Multi) Mode** (send multiple recipe photos/texts across messages, say `DONE` / `FINITO` to generate `{ "mode": "multi", "recipes": [...] }`).
  - **Copy AI Prompt** copies standardized bilingual (**Italian & English**) prompts for ChatGPT, Gemini, or Claude with clipboard fallback.
  - **Import from AI JSON** uses a tolerant Zod parser and opens either the pre-filled form or the **Bulk Import Review Queue**.
- **Cook Mode & Servings Scaler (`RecipeDetail`, `CookModeView`, `servingsScale.ts`, `useWakeLock`):**
  - Interactive servings stepper and multiplier presets (`½×`, `1×`, `1.5×`, `2×`, `3×`) that recalculate ingredient quantities live while leaving `"q.b."` / `"to taste"` untouched.
  - Checkable ingredients on both the recipe page and full-screen **Cook Mode**, plus focused step-by-step navigation (`Focus Step` / `All Steps`, keyboard `ArrowLeft`/`ArrowRight`/`Escape`), progress reset, and Screen Wake Lock keep-awake support.
- **Offline Recipe Cache (`offlineCache.ts`, `useOnlineStatus`):**
  - Stale-while-revalidate IndexedDB caching stores your latest synced recipes, groups, and cached recipe photos locally so your cookbook stays searchable and cookable even offline, then syncs automatically when reconnected.
- **Sharing with Friends (`sharing.ts`, `ShareModal`, `SharedView`):**
  - Generate revocable read-only share links (`?share=<token>`) for individual recipes or entire collections, while keeping all other user data isolated by RLS and private Storage policies.
  - Friends can open shared links without signing in, scale servings, use Cook Mode, or sign in to save a copy into their own recipe book.
- **Full JSON Backup & Restore (`backupExport.ts`, `backupImport.ts`, `BackupRestoreModal`):**
  - One-click **Export JSON** downloads a `schema_version: 1` backup (`ricette-backup-YYYY-MM-DD.json`).
  - **Restore** validates backup JSON, restores missing groups, and offers duplicate-skipping or import-all restoration.
- **Compressed Photo Uploads (`imageCompression.ts`, `photoStorage.ts`):**
  - Client-side compression via lazy-loaded `browser-image-compression` (max 1080px, WebP, target ~150 KB, max 512 KB) stored in the private `recipe-photos` bucket (`<user_id>/<recipe_id>.webp`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8 (Rolldown code-splitting), Tailwind CSS v4, `vite-plugin-pwa`, `lucide-react`
- **Backend:** Supabase (`@supabase/supabase-js`, PostgreSQL, Auth, Private Storage, RLS)
- **Validation & Media:** `zod`, `browser-image-compression`
- **Testing & Linting:** `vitest`, `oxlint`

---

## Project Structure

```text
├── .env.example                    # Safe template for VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY
├── .github/workflows/deploy.yml    # Automated GitHub Pages build & deploy workflow
├── .gitignore                      # Excludes .env*, build outputs, node_modules
├── index.html                      # App shell, fonts, PWA icons
├── public/                         # PWA icons (icon.svg, pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png)
├── supabase/
│   └── schema.sql                  # Full PostgreSQL schema, indexes, RLS policies, search/share RPCs & Storage policies
├── src/
│   ├── components/
│   │   ├── AiImportModal.tsx       # Single & Bulk Copy AI Prompt + tolerant JSON import
│   │   ├── AuthView.tsx            # Supabase Email/Password sign-in & Local Demo Mode entry
│   │   ├── BackupRestoreModal.tsx  # Restore groups & recipes from backup JSON
│   │   ├── BrandLogo.tsx           # Inline terracotta recipe book SVG mark
│   │   ├── BulkImportReview.tsx    # Multi-import review queue, bulk group assignment & per-item editing
│   │   ├── CookModeView.tsx        # Full-screen step-by-step Cook Mode with Wake Lock & scaler
│   │   ├── GroupsManagerModal.tsx  # Create, edit, color-code, share, and delete groups
│   │   ├── Header.tsx              # Navigation, Import AI, New Recipe, Restore, Export JSON, Offline badge, Sign Out
│   │   ├── RecipeCard.tsx          # Library recipe card with photo/editorial cover & matched ingredient pills
│   │   ├── RecipeDetail.tsx        # Cookbook detail view with scaler, checkable ingredients, Share & Cook Mode
│   │   ├── RecipeForm.tsx          # Create/Edit form with WebP photo compression & AI pre-fill
│   │   ├── SearchFilterBar.tsx     # Search input, group filters, and multi-ingredient fridge chips
│   │   ├── ShareModal.tsx          # Create, copy, preview, reset, and revoke friend share links
│   │   └── SharedView.tsx          # Public read-only shared recipe & collection viewer
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Supabase Auth session, offline fallback cache session & demo mode provider
│   │   └── authContextValue.ts
│   ├── hooks/
│   │   ├── useAuth.ts
│   │   ├── useOnlineStatus.ts
│   │   └── useWakeLock.ts
│   ├── lib/
│   │   ├── aiImport.ts             # Bilingual single & bulk AI prompts, Zod schemas, tolerant JSON parser
│   │   ├── backupExport.ts         # Full JSON backup generator & downloader
│   │   ├── backupImport.ts         # Backup JSON validator & duplicate-aware restore planner
│   │   ├── clipboard.ts            # Clipboard copy helper with execCommand fallback
│   │   ├── dataStore.ts            # Shared DataStore interface
│   │   ├── externalLinks.ts        # Link host label inference & URL validation
│   │   ├── imageCompression.ts     # Lazy-loaded client-side WebP/1080px/~150KB compression
│   │   ├── localDemoStore.ts       # localStorage demo store with bilingual samples
│   │   ├── offlineCache.ts         # IndexedDB library snapshot & photo blob cache
│   │   ├── photoStorage.ts         # Private Storage upload, cleanup & cached signed URLs
│   │   ├── recipeFilters.ts        # Title, group, and multi-ingredient filtering & suggestions
│   │   ├── servingsScale.ts        # Servings stepping & quantity scaling helpers
│   │   ├── sharing.ts              # Friend share store, URL helpers & read-only fetcher
│   │   ├── supabase.ts             # Supabase client with URL normalization
│   │   └── supabaseStore.ts        # Live PostgreSQL + Storage DataStore implementation
│   ├── types/
│   │   └── recipe.ts               # Shared TypeScript domain & sharing models
│   ├── App.tsx                     # Root application state, lazy views, offline cache & share routing
│   ├── index.css                   # Tailwind CSS v4 entry & theme tokens
│   └── main.tsx                    # React mount + AuthProvider + PWA service worker registration
├── vite.config.ts                  # Vite, Tailwind, Rolldown code-splitting & PWA manifest
└── vitest.config.ts                # Vitest configuration
```

---

## Supabase Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Apply the database & storage schema:**
   - Open **SQL Editor** in your Supabase Dashboard.
   - Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and run it (re-run safely anytime — it is idempotent and includes the Phase 3 `share_links` table, `get_shared_resource` RPC, and shared photo Storage policy).
   - This creates:
     - Tables: `public.recipes`, `public.recipe_ingredients`, `public.groups`, `public.recipe_groups`, `public.share_links`
     - Triggers for `updated_at` timestamps and lowercase `base_name` normalization
     - Indexes (`pg_trgm` + B-tree) for fast title, multi-ingredient, and token lookup
     - Strict per-user RLS policies on all tables
     - `public.search_recipes_by_ingredients(text[], boolean)` (`SECURITY INVOKER`) and `public.get_shared_resource(text)` (`SECURITY DEFINER`)
     - Private `recipe-photos` Storage bucket (512 KB cap; `image/webp`, `image/jpeg`, `image/png`) with owner + active-share RLS policies
3. **Configure Authentication:**
   - Go to **Authentication -> Providers** and ensure **Email** is enabled.
   - Under **Authentication -> URL Configuration**, set **Site URL** to `https://diegoferra1.github.io/ricette/` (in production) and add your local (`http://localhost:5173`) and production URLs (`https://diegoferra1.github.io/ricette/`, `https://diegoferra1.github.io/ricette/**`) to **Redirect URLs**.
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
  4. In Supabase **Authentication -> URL Configuration**, set **Site URL** and **Redirect URLs** to `https://diegoferra1.github.io/ricette/` (plus `https://diegoferra1.github.io/ricette/**`).
- **Vercel / Cloudflare Pages:**
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`

---

## Security & Public-Repo Hygiene

- **Never commit `.env` or `.env.local`** — both are excluded in `.gitignore`.
- **Never put `SUPABASE_SERVICE_ROLE_KEY` in frontend code or `VITE_*` variables.** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are safe to expose in browser bundles.
- All database access and photo storage paths (`<user_id>/<filename>`) are enforced server-side by PostgreSQL **Row Level Security**.
