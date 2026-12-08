# Ricette Private Backup Repository

Automated daily encrypted-in-transit snapshot of **Ricette** Supabase data (`public` recipe tables, per-user 1-click app-restorable v1 JSON exports, and private `recipe-photos` Storage files).

> **Keep this repository Private.** The backup workflow intentionally aborts before touching Supabase if GitHub reports the repository as public.

---

## Required GitHub Repository Setup

1. Verify **Settings -> General -> Danger Zone** shows this repository is **Private**.
2. Go to **Settings -> Secrets and variables -> Actions -> Repository secrets** and add:
   - `SUPABASE_URL`: Your Supabase Project URL (`https://<project-ref>.supabase.co`)
   - `SUPABASE_SECRET_KEY`: Your Supabase **Secret API key** (`sb_secret_...`) from **Supabase Dashboard -> Project Settings -> API Keys** (legacy `service_role` JWTs via `SUPABASE_SERVICE_ROLE_KEY` are also supported, though `sb_secret_...` is recommended).
3. Ensure **Settings -> Actions -> General -> Workflow permissions** allows **Read and write permissions** (or uses the workflow's `permissions: contents: write`).
4. Run **Actions -> Backup Supabase Database & Photos -> Run workflow** to trigger an immediate initial backup.

---

## Backup Directory Layout

```text
backup/
├── manifest.json                         # Deterministic counts + aggregate SHA-256 checksum
├── photos-index.json                     # Metadata & SHA-256 index for zero-egress incremental photo sync
├── tables/                               # Full raw table exports (canonical sorted JSON)
│   ├── groups.json
│   ├── recipe_groups.json
│   ├── recipe_ingredients.json
│   ├── recipes.json
│   └── share_links.json
├── users/
│   └── <user_id>/
│       └── ricette-backup.json           # 1-click Ricette PWA v1 backup (restorable via Header -> Restore)
└── photos/
    └── <user_id>/
        └── <recipe_id>-<timestamp>.webp  # Mirror of private recipe-photos Storage bucket
```

---

## Security & Privacy Guarantees

- **Strict private-only execution:** Both the workflow (via `github.event.repository.private` + live `gh api` check) and `scripts/supabaseBackup.mjs` fail closed if the repository is public.
- **No secret or data leakage in logs:** Workflow logs record only aggregate counts (`users=`, `groups=`, `recipes=`, `photos=`). No recipe titles, notes, share tokens, user UUIDs, file paths, HTTP error bodies, or API keys are printed. `git commit` and `git push` run with `--quiet`.
- **No artifact/cache persistence outside Git:** No GitHub Actions artifacts or caches are uploaded.
- **Atomic snapshot updates:** Backups are staged in a temporary directory and swapped cleanly only after all table and photo requests succeed, so failed runs never corrupt prior backups.
- **Zero-noise Git history:** Canonical key sorting, deterministic ordering, and incremental SHA-256 photo checks ensure daily 03:00 UTC runs keep Supabase Free Tier awake while creating Git commits **only when database data or photos actually change**.

---

## Restoring from Backup

### 1. Fast 1-Click Recipe & Group Restore (Inside Ricette App)
1. Download `backup/users/<your_user_id>/ricette-backup.json` from this private repo.
2. Open **Ricette**, sign in, click **Restore** in the header, and select `ricette-backup.json`.
3. Choose **Skip duplicates** or **Import all**. All recipes, favorite flags (`is_favorite`), ingredients, instructions, notes, links, and groups are restored immediately.

### 2. Restoring Photos (`recipe-photos` Storage Bucket)
`ricette-backup.json` records each recipe's `photo_path` (`<user_id>/<filename>`), while the image binaries live under `backup/photos/<user_id>/<filename>`.
- If restoring into the same Supabase account/user ID, upload files from `backup/photos/<user_id>/` back to the private `recipe-photos` bucket preserving `<user_id>/<filename>`.
- Alternatively, attach photos via **Edit Recipe** after JSON import.

### 3. Restoring Raw Relational Tables / Share Links
All normalized database rows (including `share_links` tokens) are preserved in `backup/tables/*.json` ordered deterministically for direct SQL/API recovery if needed.
