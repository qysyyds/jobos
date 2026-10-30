# JobOS V1 foundation

A local Next.js App Router codebase for a Canadian job-search workspace. TypeScript, Tailwind v4, shadcn/ui source-owned Button/Card primitives, Radix Slot, and Lucide icons.

## Run

Requires Node.js 20.9+ and pnpm.

```sh
pnpm install
pnpm dev
```

Open http://localhost:3000. The root redirects to `/dashboard`.

```sh
pnpm typecheck
pnpm build
```

## Included

- Responsive shared sidebar and six routes: Dashboard, Discover, Saved, Applications, Analytics, Settings.
- Accessible navigation and a sample Discover feed with working text/type filters.
- Explicit demo labeling, no invented live openings, no database required to run.
- Domain interfaces for companies, jobs, applications, folders, saved jobs, resume versions, and application events.
- Lazy browser/server Supabase factories. Copy `.env.example` to `.env.local` when connecting Supabase; no credentials are required for demo mode.
- `JobRepository` persistence boundary and `JobSource` ingestion contract for a future ats-jobs adapter.
- shadcn `components.json`, shared utility, and editable UI primitives. Add additional components using the shadcn CLI.

## Verification

TypeScript and the production build passed. The browser preview rendered Dashboard and Discover, and a search for “actuarial” correctly narrowed three samples to one. Scripts use Webpack because this environment restricts a local process required by Turbopack.

## Structure

```text
src/app/                 Pages and shared layout
src/components/          Workspace shell and reusable UI
src/lib/demo.ts          Clearly labeled sample catalog
src/lib/repository.ts    Persistence contract
src/lib/ingestion/       ATS source boundary
src/lib/supabase/        Client factories (unused in demo)
src/types/domain.ts      Domain contracts
supabase/README.md       Database/RLS integration plan
```

## Next milestones

1. Add Supabase migrations, generated database types, authentication, RLS, and a repository implementation.
2. Connect an ats-jobs adapter, normalize source IDs, deduplicate, and surface freshness.
3. Implement save/ignore, folders, application transitions with event history, and resume storage.
4. Derive analytics from actual application records.

Saved, Applications, Analytics, and Settings are intentional placeholders. Dashboard counters represent an empty workspace; sample jobs exist only in Discover. Folder labels are illustrative. No saved state, uploads, authentication, background jobs, Outlook, browser autofill, or automatic submission is implemented.

No external font or image requests are needed. The codebase is intended for conventional Next.js hosting such as Vercel; nothing is deployed by this skeleton.
