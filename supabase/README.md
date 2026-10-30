# Supabase integration boundary

The skeleton deliberately ships without live database calls or an applied migration.

Next milestone:
1. Create a Supabase project and configure `.env.local` from `.env.example`.
2. Add authentication and a session-refresh proxy before protected pages.
3. Create migrations for companies, jobs, folders, saved_jobs, resume_versions, applications, and application_events using `src/types/domain.ts` as the domain contract.
4. Enforce row-level security on every user-owned table using `auth.uid() = user_id`. Validate ownership on folder, resume, application and event references. Keep resume files in a private bucket with owner-scoped policies.
5. Generate database types into `src/types/database.ts`, then type the client factories and implement `JobRepository`.
6. Use a server-only ingestion writer for public catalog updates. Never expose service-role credentials to the browser.

Recommended constraints: unique `(source, source_id)` on jobs; unique `(user_id, job_id)` on saved_jobs; foreign keys for all entity relationships; UTC timestamptz columns. Use a transaction for application status changes and their events. The domain uses camelCase; map explicitly to SQL snake_case in the repository.
