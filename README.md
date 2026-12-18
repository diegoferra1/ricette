# Ricette

Personal & friends **Recipe Manager PWA** backed by Supabase (PostgreSQL, Auth, and private Storage), designed to stay completely free-tier friendly and safe to host in a public GitHub repository.

## Features Implemented (Phase 1 – Phase 4)

- **Multi-Device Cloud Sync & Auth (`AuthContext`, `AuthView`):**
  - **Continue with Google** (OAuth) and **Email/Password** sign-in and registration via Supabase Auth (with explicit subpath `redirectTo` / `emailRedirectTo` support, OAuth callback error handling, and defensive URL normalization).
  - Strict Row Level Security (RLS) on all tables (`recipes`, `recipe_ingredients`, `groups`, `recipe_groups`, `share_links`) and private Storage (`recipe-photos`).
  - Built-in **Local Demo Mode** (`localStorage`-backed with bilingual sample recipes) so you can test every feature immediately even before configuring `.env.local`.
- **Recipe & Many-to-Many Group CRUD (`supabaseStore.ts`, `RecipeForm`, `GroupsManagerModal`):**
  - Create, view, edit, and delete recipes with structured ingredients, ordered preparation steps, servings, prep/cook times, notes, and source language.
  - Organize recipes into multiple color-coded groups/collections (e.g. *Grandma's Recipes*, *TikTok*, *Weeknight*). Deleting a group keeps all recipes safe.
- **Favorites (`is_favorite` Flag & Filter):**
  - One-tap star toggle on recipe cards (`RecipeCard`) and recipe detail pages (`RecipeDetail`) backed by a dedicated `toggleFavorite` store method (`supabaseStore.ts` & `localDemoStore.ts`).
  - **Favorites** filter pill with live recipe count in `SearchFilterBar`, composable with group pills, keyword search, and fridge ingredient filters.
  - Backward-compatible with existing IndexedDB offline snapshots and v1 JSON backup exports/restores.
- **Structured Ingredients & "What's in My Fridge" Search (`SearchFilterBar`, `recipeFilters.ts`):**
  - Ingredients store normalized lowercase singular `base_name`, `detail`, nullable `quantity` (for `"q.b."` / `"to taste"`), `unit`, and `category`.
  - Filter by title/keyword, favorites, group pill, and one or more pantry/fridge ingredients with autocomplete chips and **Match ALL / Match ANY** toggle.
- **Zero-Cost BYO-LLM Import (`aiImport.ts`, `AiImportModal`, `BulkImportReview`):**
  - Supports both **Single Recipe Mode** and **Bulk Import (Multi) Mode** (send multiple recipe photos/texts across messages, say `DONE` / `FINITO` to generate `{ "mode": "multi", "recipes": [...] }`).
  - **Copy AI Prompt** copies standardized bilingual (**Italian & English**) prompts for ChatGPT, Gemini, or Claude with clipboard fallback.
  - **Import from AI JSON** uses a tolerant Zod parser and opens either the pre-filled form or the **Bulk Import Review Queue**.
- **Cook Mode, Servings Scaler & Preset Step Timers (`RecipeDetail`, `CookModeView`, `stepTimers.ts`, `servingsScale.ts`, `useWakeLock`):**
  - Interactive servings stepper and multiplier presets (`½×`, `1×`, `1.5×`, `2×`, `3×`) that recalculate ingredient quantities live while leaving `"q.b."` / `"to taste"` untouched.
  - Checkable ingredients on both the recipe page and full-screen **Cook Mode**, plus focused step-by-step navigation (`Focus Step` / `All Steps`, keyboard `ArrowLeft`/`ArrowRight`/`Escape`), progress reset, and Screen Wake Lock keep-awake support.
  - Bilingual (**Italian & English**) duration detector (`parseStepDurations`) detects step times (`15 min`, `10–12 minuti`, `1 ora`, `1h 30m`, `45 sec`, `45 secondi`, `2 ore`) and stages them in a **ready/paused state for manual start** — plus a manual **Add Timer** control, editable minutes/seconds and `-1m` / `-30s` / `+30s` / `+1m` adjustments before start or after reset, concurrent timers in a sticky dock (Start / Pause / Resume / Reset / Dismiss), and a gentle Web Audio API completion chime.
- **Real Browser History & Back-Button Navigation (`routing.ts`, `useAppRoute.ts`):**
  - Synchronizes app views (`library`, `detail`, `edit`, `cook`, `create`, `bulk-review`, and shared collection drill-down) with the History API (`pushState` / `replaceState` + `popstate`) while preserving GitHub Pages subpath routing (`import.meta.env.BASE_URL`) and `?share=<token>` links.
  - Supports browser/PWA Back-button navigation and clean refresh/deep-link restoration.
- **Warm Dark Mode & IT/EN Interface Toggle (`ThemeContext`, `I18nContext`, `PreferenceControls`):**
  - Warm espresso/charcoal dark editorial palette in `src/index.css` with no-flash initialization in `index.html`, `prefers-color-scheme` default, `localStorage` persistence, and `<meta name="theme-color">` sync.
  - Strongly typed **IT / EN** UI localization (`src/lib/i18n.ts`) defaulting from `navigator.language`, synced to `<html lang>`, while keeping user-authored recipe content and bilingual BYO-LLM prompts intact.
- **Offline Recipe Cache (`offlineCache.ts`, `useOnlineStatus`):**
  - Stale-while-revalidate IndexedDB caching stores your latest synced recipes, groups, and cached recipe photos locally so your cookbook stays searchable and cookable even offline, then syncs automatically when reconnected.
- **Sharing with Friends (`sharing.ts`, `ShareModal`, `SharedView`):**
  - Generate revocable read-only share links (`?share=<token>`) for individual recipes or entire collections, while keeping all other user data isolated by RLS and private Storage policies.
  - Friends can open shared links without signing in, scale servings, use Cook Mode, or sign in to save a copy into their own recipe book.
- **Full JSON Backup & Restore (`backupExport.ts`, `backupImport.ts`, `BackupRestoreModal`):**
  - One-click **Export JSON** downloads a `schema_version: 1` backup (`ricette-backup-YYYY-MM-DD.json`).
  - **Restore** validates backup JSON, restores missing groups, preserves `is_favorite` (defaulting legacy backups to `false`), and offers duplicate-skipping or import-all restoration.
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
├── docs/
│   └── backup-ricette/             # Private backup repo workflow & restore guide
├── index.html                      # App shell, fonts, PWA icons & no-FOUC theme/locale init
├── public/                         # PWA icons (icon.svg, pwa-192x192.png, pwa-512x512.png, apple-touch-icon.png)
├── scripts/
│   └── supabaseBackup.mjs          # Zero-dependency Supabase DB, v1 JSON & private photo backup script
├── supabase/
│   └── schema.sql                  # Idempotent PostgreSQL schema (incl. is_favorite), indexes, RLS, RPCs & Storage
├── src/
│   ├── components/
│   │   ├── AiImportModal.tsx       # Single & Bulk Copy AI Prompt + tolerant JSON import
│   │   ├── AuthView.tsx            # Supabase Google OAuth & Email/Password sign-in, Local Demo Mode & theme/lang controls
│   │   ├── BackupRestoreModal.tsx  # Restore groups & recipes from backup JSON
│   │   ├── BrandLogo.tsx           # Inline terracotta recipe book SVG mark
│   │   ├── BulkImportReview.tsx    # Multi-import review queue, bulk group assignment & per-item editing
│   │   ├── CookModeView.tsx        # Full-screen Cook Mode with Wake Lock, scaler & preset step timers
│   │   ├── GroupsManagerModal.tsx  # Create, edit, color-code, share, and delete groups
│   │   ├── Header.tsx              # Navigation, PreferenceControls, Import AI, New Recipe, Restore, Export, Sign Out
│   │   ├── PreferenceControls.tsx  # Compact IT/EN and Warm Dark Mode toggles
│   │   ├── RecipeCard.tsx          # Library recipe card with favorite toggle, cover & matched ingredient pills
│   │   ├── RecipeDetail.tsx        # Cookbook detail view with scaler, favorite toggle, Share & Cook Mode
│   │   ├── RecipeForm.tsx          # Create/Edit form with WebP photo compression & AI pre-fill
│   │   ├── SearchFilterBar.tsx     # Search input, favorites & group pills, and fridge ingredient chips
│   │   ├── ShareModal.tsx          # Create, copy, preview, reset, and revoke friend share links
│   │   └── SharedView.tsx          # Public read-only shared recipe & collection viewer
│   ├── contexts/
│   │   ├── AuthContext.tsx         # Supabase Auth session (Google OAuth & email), offline fallback cache & demo provider
│   │   ├── authContextValue.ts
│   │   ├── I18nContext.tsx         # IT/EN locale persistence & dictionary provider
│   │   ├── i18nContextValue.ts
│   │   ├── ThemeContext.tsx        # Light/Warm Dark theme persistence & meta theme-color sync
│   │   └── themeContextValue.ts
│   ├── hooks/
│   │   ├── useAppRoute.ts          # Browser History API route synchronization
│   │   ├── useAuth.ts
│   │   ├── useI18n.ts
│   │   ├── useOnlineStatus.ts
│   │   ├── useTheme.ts
│   │   └── useWakeLock.ts
│   ├── lib/
│   │   ├── aiImport.ts             # Bilingual single & bulk AI prompts, Zod schemas, tolerant JSON parser
│   │   ├── backupExport.ts         # Full JSON backup generator & downloader
│   │   ├── backupImport.ts         # Backup JSON validator & duplicate-aware restore planner
│   │   ├── clipboard.ts            # Clipboard copy helper with execCommand fallback
│   │   ├── dataStore.ts            # Shared DataStore interface
│   │   ├── externalLinks.ts        # Link host label inference & URL validation
│   │   ├── i18n.ts                 # Strongly typed IT/EN dictionary & locale detection
│   │   ├── imageCompression.ts     # Lazy-loaded client-side WebP/1080px/~150KB compression
│   │   ├── localDemoStore.ts       # localStorage demo store with bilingual samples & favorites
│   │   ├── oauth.ts                # Google OAuth redirect, callback error parsing & provider check
│   │   ├── offlineCache.ts         # IndexedDB library snapshot & photo blob cache
│   │   ├── photoStorage.ts         # Private Storage upload, cleanup & cached signed URLs
│   │   ├── recipeFilters.ts        # Title, favorites, group, and multi-ingredient filtering
│   │   ├── routing.ts              # Subpath-aware URL query parsing & serialization helpers
│   │   ├── servingsScale.ts        # Servings stepping & quantity scaling helpers
│   │   ├── sharing.ts              # Friend share store, URL helpers & read-only fetcher
│   │   ├── stepTimers.ts           # Bilingual IT/EN step duration parser, formatting & Web Audio chime
│   │   ├── supabase.ts             # Supabase client with URL normalization
│   │   └── supabaseStore.ts        # Live PostgreSQL + Storage DataStore implementation
│   ├── types/
│   │   └── recipe.ts               # Shared TypeScript domain & sharing models
│   ├── App.tsx                     # Root application state, History routing, offline cache & share routing
│   ├── index.css                   # Tailwind CSS v4 entry, light & warm dark theme tokens
│   └── main.tsx                    # React mount + Theme/I18n/Auth providers + PWA registration
├── vite.config.ts                  # Vite, Tailwind, Rolldown code-splitting & PWA manifest
└── vitest.config.ts                # Vitest configuration
```

---

## Supabase Setup

1. **Create a Supabase project** at [supabase.com](https://supabase.com).
2. **Apply the database & storage schema:**
   - Open **SQL Editor** in your Supabase Dashboard.
   - Paste the full contents of [`supabase/schema.sql`](supabase/schema.sql) and run it (re-run safely anytime — it is idempotent and includes `is_favorite`, the `share_links` table, `get_shared_resource` RPC, and shared photo Storage policies).
   - **Existing Supabase deployments:** If you set up Ricette earlier, re-run the updated [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor so the `is_favorite` column (`alter table public.recipes add column if not exists is_favorite ...`), its partial index, and the updated `search_recipes_by_ingredients` RPC are applied.
   - This creates:
     - Tables: `public.recipes` (including `is_favorite`), `public.recipe_ingredients`, `public.groups`, `public.recipe_groups`, `public.share_links`
     - Triggers for `updated_at` timestamps and lowercase `base_name` normalization
     - Indexes (`pg_trgm` + B-tree + partial favorite index) for fast title, favorites, multi-ingredient, and token lookup
     - Strict per-user RLS policies on all tables
     - `public.search_recipes_by_ingredients(text[], boolean)` (`SECURITY INVOKER`) and `public.get_shared_resource(text)` (`SECURITY DEFINER`)
     - Private `recipe-photos` Storage bucket (512 KB cap; `image/webp`, `image/jpeg`, `image/png`) with owner + active-share RLS policies
3. **Configure Authentication:**
   - Go to **Authentication -> Providers** and ensure **Email** is enabled.
   - Under **Authentication -> URL Configuration**, set **Site URL** to `https://diegoferra1.github.io/ricette/` (in production) and add your local (`http://localhost:5173`, `http://localhost:5173/**`) and production URLs (`https://diegoferra1.github.io/ricette/`, `https://diegoferra1.github.io/ricette/**`) to **Redirect URLs**.
   - **Enable Sign in with Google (Free):**
     1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and open **Google Auth Platform** (or **APIs & Services -> OAuth consent screen**). Set Audience to **External**, configure your app name/branding, and verify scopes include `openid`, `.../auth/userinfo.email`, and `.../auth/userinfo.profile`.
     2. Under **Clients** (**Credentials -> Create Credentials -> OAuth client ID**), select **Web application**:
        - **Authorized JavaScript origins:** `https://diegoferra1.github.io` and `http://localhost:5173`
        - **Authorized redirect URIs:** `https://<your-project-ref>.supabase.co/auth/v1/callback`
     3. Copy the Google **Client ID** and **Client Secret**, open **Supabase Dashboard -> Authentication -> Providers -> Google**, enable it, paste both values, and save. *(Never put the Google Client Secret in this repository or any `VITE_*` variable — it belongs strictly in Supabase Auth settings.)*
     4. **Automatic account linking:** If you already signed up with Email/Password, signing in with Google using the same verified email automatically accesses the same recipe book.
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

## Automated Private Database & Photo Backups

Because this application repository (`diegoferra1/ricette`) is **public**, automated database and photo backups are designed to execute strictly inside your **private** backup repository ([`diegoferra1/backup-ricette`](https://github.com/diegoferra1/backup-ricette)) so that `SUPABASE_SECRET_KEY`, backup logs, recipe data, share tokens, and private photos never touch public infrastructure.

- **What gets backed up (`backup/` inside `backup-ricette`):**
  - Full canonical JSON exports of `groups`, `recipes`, `recipe_ingredients`, `recipe_groups`, and `share_links` (`backup/tables/*.json`)
  - Per-user 1-click app-restorable v1 backups (`backup/users/<user_id>/ricette-backup.json`, directly importable via **Header -> Restore**)
  - Mirror of the private `recipe-photos` Storage bucket (`backup/photos/<user_id>/...`) with SHA-256 incremental sync (`photos-index.json`) so unchanged runs incur zero photo egress and zero noisy Git commits
- **Privacy & safety hardening:**
  - **Triple private-repo guard:** The workflow verifies both `github.event.repository.private` and live `gh api` visibility before checkout, and `scripts/supabaseBackup.mjs` fails closed unless `REPO_IS_PRIVATE=true`.
  - **Key hygiene & no-log-leak policy:** Supports modern `sb_secret_...` keys (sent strictly in `apikey`, never `Authorization: Bearer`) and legacy `service_role` JWTs; redirects are disallowed (`redirect: 'error'`); no recipe text, user UUIDs, tokens, or error bodies are printed in Actions logs; no Actions artifacts or caches are uploaded.
  - **Daily schedule (`03:00 UTC`):** Runs daily via GitHub's single-repo `GITHUB_TOKEN`, preventing Supabase Free Tier 7-day inactivity auto-pauses.

### Setup in Private `diegoferra1/backup-ricette`

1. Ensure `diegoferra1/backup-ricette` is set to **Private** on GitHub.
2. Copy [`scripts/supabaseBackup.mjs`](scripts/supabaseBackup.mjs) to `scripts/supabaseBackup.mjs` and [`docs/backup-ricette/.github/workflows/backup-supabase.yml`](docs/backup-ricette/.github/workflows/backup-supabase.yml) to `.github/workflows/backup-supabase.yml` (and optionally [`docs/backup-ricette/README.md`](docs/backup-ricette/README.md) to `README.md`) inside `diegoferra1/backup-ricette`.
3. In `diegoferra1/backup-ricette` **Settings -> Secrets and variables -> Actions -> Secrets**, add `SUPABASE_URL` and `SUPABASE_SECRET_KEY`, then run **Actions -> Backup Supabase Database & Photos -> Run workflow**. See [`docs/backup-ricette/README.md`](docs/backup-ricette/README.md) for restore instructions.

---

## Security & Public-Repo Hygiene

- **Never commit `.env` or `.env.local`** — both are excluded in `.gitignore`.
- **Never put `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in frontend code, public repos, or `VITE_*` variables.** Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (`sb_publishable_...`) are safe to expose in browser bundles.
- All database access and photo storage paths (`<user_id>/<filename>`) are enforced server-side by PostgreSQL **Row Level Security**.
