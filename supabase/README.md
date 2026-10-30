# Supabase foundation

Local `.env.local` contains the project URL and publishable key; it is ignored by Git.
Configuration alone does not create tables or switch the UI away from demo mode.

## Apply the first migration

1. Open the intended JobOS project in Supabase Dashboard and select **SQL Editor → New query**.
2. Copy the entire contents of `migrations/202610300001_jobos_foundation.sql` into the editor.
3. Run it once. The SQL is transactional: any error rolls back all changes. Do not rerun after success; this is a versioned migration, not an idempotent setup script.
4. Run `verify-foundation.sql` in a separate query. Expect 13 tables with `exists` and `rls_enabled` both true, one private resume bucket with the expected size limit, and two application triggers.
5. If execution fails, retain the exact error. Do not drop existing tables or disable RLS to work around it.

## Implemented in the migration

- Shared, authenticated-read-only company/job catalog; server-only catalog writes.
- Source registry and multiple external source records per canonical job.
- User-owned viewed/ignored states, saved jobs, multiple folders per saved job, resume versions, applications, preferences, and saved searches.
- Composite owner foreign keys prevent linking another user's folder, resume, or application.
- Application changes generate history in the same transaction; client access to history is read-only.
- First application timestamp is preserved; draft-to-applied fills it automatically. Backfilled non-draft records may supply their historical timestamp on creation.
- Private 10 MiB PDF/DOCX resume storage using `<user UUID>/<unique filename>`. Client overwrites/deletions are intentionally unavailable so referenced versions remain stable.
- One application per user/job. Reapplication cycles are outside this initial model.

## Validation and remaining work

Applied successfully on 2026-10-30 to the configured JobOS Supabase project through its SQL Editor. Read-only verification confirmed all 13 tables have RLS enabled, one private 10 MiB resume bucket, two application triggers, nine owner policies, and two resume storage policies. This verifies structure, not cross-user behavioral isolation; verify ownership policies with two authenticated test users before shipping.

After successful execution: generate `src/types/database.ts` from the actual database, align the domain mappings (camelCase to SQL snake_case), implement authentication/session refresh and the repository, then connect the pages. The existing `domain.ts` and read-only repository remain skeleton contracts; do not assume they already match every new column.

Do not expose a service-role or secret key to the browser or commit it. No deployment, ingestion scheduler, Outlook integration, autofill, or automated submission is included.
