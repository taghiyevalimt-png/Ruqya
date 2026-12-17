# Database backup

## What is backed up
Every night `.github/workflows/backup.yml` copies the whole Supabase database the way Supabase documents for moving
a project:

| file in the archive | contents |
|---|---|
| `roles.sql` | database roles (`supabase db dump --remote=<url> --role-only`) |
| `schema.sql` | tables, functions, triggers, row-level security policies, grants (`supabase db dump`) |
| `post-schema.sql` | the exact privileges and realtime membership of schema `public`, applied after `schema.sql` (a new project's default privileges would otherwise widen access, e.g. make `readers.price` readable) |
| `auth-columns.sql` | `alter table auth.… add column if not exists …` for every sign-in column of the source: when Supabase has upgraded the hosted sign-in service and the target stack is older, the data still fits (structure only) |
| `data.sql` | all rows, including the sign-in accounts `auth.users` (with password hashes) and `auth.identities` (`supabase db dump --data-only --use-copy`) |
| `public-auth-storage.dump` | a second, standard `pg_dump -Fc` copy of schemas `public`, `private`, `auth`, `storage` (for `pg_restore`); since 09.12 WITHOUT the rows of `audit_log` (the journal) — restore the journal from the main copy |
| `manifest-*.txt`, `manifest-query.sql` | row count and content hash (md5) per table, structure fingerprints; no personal data. Since 17.12 only inside the encrypted archive |

Not in the database and so not in the backup: Authentication settings (sign-ups off, Site URL, e-mail templates),
API keys and the JWT secret, the app code (that is in this repository). There are no Storage files and no Edge
Functions.

Each night the job also proves the copy works: it restores it into a fresh Supabase stack on the GitHub runner
(not connected to the live project), checks that every table's count and hash equal the live database's and that
the structure is identical, and opens the app on the copy with a temporary admin, which must see every appointment.
If anything differs the job fails (GitHub e-mails the person who last changed the schedule in the workflow file; check the Actions tab now and then).

## Schedule, retention, RPO
- Four times a day at 05:17, 11:17, 17:17 and 23:17 UTC (09:17, 15:17, 21:17, 03:17 in Baku; GitHub often starts late); also by hand:
  Actions > Database backup > Run workflow.
- Kept as a GitHub Actions artifact `ruqya-backup-<UTC time>` (`-UNVERIFIED` added when a check failed or did not
  run): `ruqya-backup-<UTC>.tar.gpg` (AES-256, passphrase), `.sha256` and `status.txt` (VERIFIED, or UNVERIFIED with
  the outcome of each check: stack / restore / smoke; no counts). Since 17.12 the row-count manifests are no longer
  next to the archive in clear (artifacts of a public repository can be downloaded by any GitHub user): they are
  inside the encrypted archive, where `scripts/restore.sh` reads them.
- Retention: 35 days; the first VERIFIED copy of each week 90 days (GitHub's maximum for artifacts; if the
  repository's own limit is lower, GitHub keeps it for that limit).
- **Recovery point objective: 24 hours** (target). With four copies a day the gap is about 6-7 hours; `backup-watch.yml`
  fails (GitHub e-mails) when the newest good copy is older than 26 hours.
- An UNVERIFIED copy is still a full encrypted copy, but do not rely on it alone. The job fails (GitHub e-mails),
  and `backup-watch.yml` (every 3 h) starts «Database backup» once more when the newest finished scheduled run
  failed; a failed start of the local check stack is tried twice within the run.
- **The owner must copy each week's archive to two places outside GitHub** (for example an external disk and a
  personal cloud drive). GitHub artifacts disappear after 35 days (the weekly one after 90), and with the GitHub account or repository.
- The passphrase (`BACKUP_PASSPHRASE` secret) must also be kept outside GitHub (a password manager, plus a sealed
  paper copy). Without it no backup can be opened; GitHub never shows a secret again.

## Set up (once)
Repository > Settings > Secrets and variables > Actions > New repository secret:
- `SUPABASE_DB_URL`: Supabase Dashboard > Connect > **Session pooler** connection string with the database password.
- `BACKUP_PASSPHRASE`: a long random passphrase (at least 20 characters), e.g. `openssl rand -base64 32`.

## Verify and decrypt
Download the artifact (Actions > the run > Artifacts) and unzip it, then:

    sha256sum -c ruqya-backup-<UTC>.tar.gpg.sha256          # must print: OK
    gpg --decrypt ruqya-backup-<UTC>.tar.gpg | tar -xf - -C <private folder>

or both at once: `scripts/restore.sh decrypt ruqya-backup-<UTC>.tar.gpg`. On Windows use Gpg4win and
`certutil -hashfile <file> SHA256`. The unpacked files contain patients' data and password hashes: keep them
private and delete them when done.

## Restore
Always into a **new, empty** project, never over the live one (`scripts/restore.sh` refuses both). Needs
`psql` 17 (`postgresql-client-17` from apt.postgresql.org).

- Test copy on your own computer (Docker): `scripts/restore.sh local <unpacked folder>`
- New supabase.com project, or self-hosted docker-compose (github.com/supabase/supabase/tree/master/docker):
  `scripts/restore.sh target <unpacked folder> "postgresql://...session pooler URI of the new project..."`

The script restores roles, schema, privileges and data in one transaction (all or nothing), then compares counts,
hashes and structure with the backup, and prints the remaining manual steps (sign-up settings, pointing the app at
the new project with `tools/configure.py`, see `.env.example`). Without the script, the same by hand:

    psql "$NEW_DB_URL" --single-transaction -v ON_ERROR_STOP=1 \
      --file roles.sql --file schema.sql --file post-schema.sql --file auth-columns.sql \
      --command 'SET session_replication_role = replica' --file data.sql


## 17.12.2026
- Schedule: four runs a day (05:17, 11:17, 17:17, 23:17 UTC) — GitHub had skipped or delayed runs (one a day 12–15.12).
- `backup-watch.yml` (every 3 h) fails, and GitHub e-mails the owner, when the newest successful backup is older than 26 h.
- The public log no longer prints row counts or content hashes (they stay in the encrypted artifact); a mismatch names only the tables.

## 17.12.2026 (evening)
- Supabase CLI: `supabase db dump --remote="$SUPABASE_DB_URL"` instead of `--db-url` (deprecated in v3, removed in
  v4); the CLI runs the same pg_dump script (compared with `--dry-run` on 3.1.0). Secret names unchanged.
- Artifact: `status.txt` instead of the manifests in clear; the weekly copy is kept 90 days; an unverified scheduled
  copy is made again by `backup-watch.yml`.
- DR export (`dr-export.yml`): the manifest is encrypted with the same key as the data (`manifest.tsv.enc`);
  `tools/dr_restore.js` opens both the new and the old form.
- Still one place (GitHub). A second place needs the owner: see RISK_REGISTER.md A6-R3.
