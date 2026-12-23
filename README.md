# JobOS V1

Canadian job-search workspace using Next.js App Router, TypeScript, Tailwind, shadcn-style primitives, and Supabase.

## Run locally

Node.js 20.9+ and pnpm are required. Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key. Never commit `.env.local`.

```sh
pnpm install --frozen-lockfile
pnpm dev --hostname 127.0.0.1
```

Open http://127.0.0.1:3000/login. Create an account, confirm its email, then return to this address and sign in with the password. If the confirmation link opens another localhost address, return to this login page manually. The Supabase dashboard login and JobOS user login are separate accounts/sessions.

```sh
pnpm typecheck
pnpm build
pnpm start --hostname 127.0.0.1
```

## Current features

- Email/password signup, sign-in, sign-out, and browser-managed Supabase session refresh.
- Dashboard, Discover, Saved, Applications and Analytics require an authenticated browser session. Database RLS enforces actual data access; UI redirects are not a security boundary.
- Search/type filters, save/unsave, ignore/restore (Show ignored), Mark applied, application status changes, notes, and read-only event history.
- Dashboard/Analytics derive saved/application counts and interview/offer counts from account records. Interview/offer metrics count applications that reached the stage, including those later rejected. Stage counts reflect current status.
- Private resume storage and folder tables are prepared, but resume uploads/selection and folder UI are not implemented yet. Settings is informational.
- Live public ATS listings from ten companies, including seven insurers, plus three optional sample jobs. Samples are hidden by default. Discover shows source timestamps, role categories, descriptions and official application links. Refresh is manual; see `scripts/ingestion/README.md`. No Outlook, autofill, or automated submission.

See `supabase/README.md` for schema setup. `seed-demo.sql` inserts sample catalog rows once (safe to rerun); the configured project already has these fixtures. `test-owner-flow.sql` creates temporary fixture users inside a transaction, asserts save/ignore/status/history and cross-user isolation, then rolls everything back. Run it only in a development project.

## Verification

TypeScript and production build pass. Browser checks confirm unauthenticated Dashboard redirects to login and the signup view renders. Database integration tests passed for save, ignore, status/history, blocked client event insertion, cross-user read/write isolation, and rollback cleanup.

Real email delivery/confirmation, signed-in browser interactions and reload persistence still require the owner's acceptance with their JobOS account. No password reset, server-rendered authenticated pages, generated database typings, or deployment is included in this milestone. Never use a service-role key in the client.

## Live catalog milestone

Pinned `ats-jobs@0.1.3` (MIT, rishilahoti/ats-jobs) is now used by the ingestion runner. Run `pnpm test:ingestion` for Canada filtering, seniority/title matching, raw-location/date handling, trusted URLs, stable IDs and failure SQL tests. The initial 10 real listings were imported and repeated import did not create duplicates. The insurance expansion adds Workday/Greenhouse sources, complete pagination, posting details, deadlines, French-title handling and a company filter. General cross-provider merging, automatic missing-posting expiry and scheduled refresh remain future work.

Insurance expansion verified: 87 real catalog jobs, including 9 Actuarial, across 10 companies / 11 boards. Seventeen ingestion tests, typecheck and build pass; signed-in company/category filtering and an official Workday job link were checked.

## Pension / statistics milestone

Added seven pension/investment/retirement sources using the existing Workday adapter, bounded parallel source reads, relevant internship filters and transparent relevance reasons. `Pension employers` and `Actuarial / statistics internships` can be combined in Discover. Direct trusted sync is prepared as `pnpm jobs:sync` but needs a local server-only Supabase key and live-write verification; no schedule is enabled. See `scripts/ingestion/README.md` and `OPEN_SOURCE_OPTIONS.md` for actual implementation versus candidate open-source components.

Pension-source acceptance completed: 45 new related roles, including 9 related internships; 132 real jobs overall. Combined pension-employer/study-internship filters were verified in the signed-in browser. 22 ingestion tests and the production build passed.


## Browsing and opportunity exploration

Discover and Saved show 10 jobs per page with previous/next and page selection.
Discover defaults to pending-only: active, unexpired, non-sample jobs not ignored
or marked applied. Counts distinguish total pending, pending after filters and
matching results. Changing filters resets page one; shrinking results clamps the
page. Catalog reads use ordered 500-row batches rather than silently stopping at
the default API row limit. Listings may still be stale; check employer availability.

Opportunities is an editorial career map with research channels, not an automated
recommendation engine or a new ingestion adapter. Settings has an editable search
profile saved in the signed-in user's Supabase auth metadata. Suggested contents
are a template requiring review/save, not verified qualifications. Profiles do not
yet affect ranking or collection. No credential or database migration is needed.

Validation: TypeScript and production build passed. Opportunity page visually
reviewed locally. Signed-in pagination/filter and profile-save acceptance remains
to be performed after login; no claim of production deployment or AI matching.


## Canadian employer directory

Open Employers (`/employers`) for 288 potential employer/brand/public-sector
entries with sector/keyword/coverage filters, counts, 20-per-page navigation and
filtered CSV export. It is a research directory, not 288 live openings or an
exhaustive national census. Core actuarial employers cite the CIA directory;
adjacent candidates cite official websites. Each entry distinguishes configured
sync from directory-only coverage and shows website/career link-check status.
Government student programs link separately to FSWEP, school co-op and RAP.
See `scripts/employers/README.md` for provenance and live-sync validation.


## Scaled source integration

Configured coverage is now 225 employer identities and 226 boards, including
200 additional full-read/database/replay-verified sources. The employer directory
has 446 entries: 42 existing directory entries were connected in this batch and
158 additional Canada-hiring employers were added. Directory only still means no
automated feed. See `scripts/ingestion/canada-scale-validation.json` for the audit.
The six-hour GitHub workflow uses ten stable shards (maximum three concurrent
runners). Secrets remain server-only; no browser refresh endpoint was introduced.


## Actuarial sourcing priority (user clarification)

Keep existing sources. The target is to ingest jobs from actuarial-relevant
employers in the original 288-entry directory, as far toward 200 as real access
allows. Directory-external sources remain but do not count toward this objective.
`AGENTS.md` preserves this scope; `src/data/original-employer-cohort.json` freezes
the original cohort. Employers defaults to the 85 entries with explicit CIA
actuarial-employer evidence; broader original and all-retained scopes remain
selectable. Evidence of actuarial work is not evidence of a current internship.

Original coverage is 73/288; the CIA-evidenced subset is 30/85. This batch added
Aon, Gallagher, PwC, Wawanesa, Swiss Re and Zurich, without changing any of the
226 previously configured source entries. Six complete feed reads, real writes,
source checkpoints and identical replay were verified; three jobs were added.
See `scripts/ingestion/original-actuarial-validation.json`. These are not 200
completed original-directory integrations.

## Waterloo external job boards

Opportunities includes a searchable directory of the 38 external job boards
provided in the WaterlooWorks list. Priorities are an editorial suggestion for
math, analytics, finance and co-op search, not a statement of current openings.

The six-hour cloud sync (shard 0) also runs a separate external-board lead
collector. It preserves the existing employer catalog and LinkedIn/Indeed
sources:

- 11 public search-index adapters look for explicitly tagged Winter/Summer 2027
  student postings on the configured board domains using Google News RSS.
  These are leads, not a verified job-board API, and can return zero or stale
  results. Original posting and Canadian location must be checked.
- We Work Remotely has a direct, attribution-preserving public RSS adapter.
  It requires an explicit eligible region, student title, relevant role,
  recent publication and stated 2027 work term.
- Other sources remain links (including Intern Insider through Waterloo's
  student portal, federal student inventory, Job Bank and Remotive). They are
  not scraped through login, and are not counted as feed integrations.

Data lives in a new owner-only saved_searches record
`jobos:external:boards:v1`. The Data Internships view shows source checks,
term filtering, attribution, and expiring leads separately from verified
employer catalog vacancies. A failed or empty read never deletes the existing
employer catalog. This uses no new database migration or client-side secret.

Validation: fixture tests include correct host, explicit work term, stale
results, direct RSS attribution and eligible region, simulated blocked/zero
results, idempotent replay, and mocked storage readback. Live acceptance on December 23, 2026: all 12 new adapters returned valid RSS responses; 7 index leads (5 Winter and 2 Summer) were saved to the owner-only record, read back, and replayed without alteration. The direct WWR feed returned zero eligible student-term matches. These are successful source checks, not 12 verified vacancy integrations. The next scheduled execution still needs monitoring. Public feed references:
https://weworkremotely.com/remote-job-rss-feed and
https://www.jobbank.gc.ca/reseau (partner XML access requirements).
