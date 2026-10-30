# Public ATS ingestion: first live catalog

## Dependency identity

Pinned npm dependency `ats-jobs@0.1.3` resolves to https://github.com/rishilahoti/ats-jobs (MIT, Rishi Lahoti). This is a DIFFERENT project from https://github.com/shunsukefuruyama/ats-jobs discussed earlier. The latter's `fetchCompany` API and 12-provider claims do not describe the npm package installed here. This adapter uses the installed package's `fetchBoard` and `normalize` exports. The first registry uses only Ashby and Lever; no Workday or actuarial-insurer coverage is claimed.

Raw locations, secondary locations, workplace mode and publication dates are retained separately because upstream normalization collapses locations and substitutes the current time for missing publication dates. Unknown publication dates stay null in JobOS.

## Refresh

```sh
pnpm jobs:fetch
```

This reads the three public boards in `companies.json` and writes:

- `work/ingestion/latest.sql`: transaction with catalog upserts and source success/failure timestamps.
- `work/ingestion/latest-report.json`: fetched/accepted counts and errors per source.

Review the report, then run the SQL in the configured JobOS project's Supabase SQL Editor. The publishable client key cannot write the shared catalog. The first import was applied and verified through the dashboard. No privileged secret was added, no public ingestion API is exposed, and no background schedule is configured. Subsequent refreshes are manual; generating SQL alone does not update Supabase. Even if one source fails, the SQL file is generated with its error record and successful sources; the command exits nonzero to flag partial failure.

## Rules and limits

- Canada is matched only against location fields, including secondary locations. `CA` by itself is not accepted because it can mean California. Explicit country names and a conservative list of Canadian provinces/cities are supported; this is not a complete geocoder. Mixed-country listings are retained when Canada is an available location.
- Accept internships/co-ops/student/new-grad titles, plus analyst/actuarial/data scientist titles without explicit senior/manager/staff/lead/director markers. This is a feed rule, NOT an eligibility or experience guarantee. Review the full description; PhD research internships may be present.
- Only HTTPS application links on the expected provider host and company board are imported. Job descriptions render as plain text.
- Stable provider + board + external-ID keys prevent duplicates on refresh and preserve existing application references. Distinct requisitions with the same title remain separate. Cross-provider duplicate merging is not implemented.
- Successful refresh updates posting content/last-seen time while preserving first-ingested time. Failures preserve previous successful data. Missing jobs are NOT automatically expired; this avoids false closures from empty/partial upstream responses. Discover warns after 48 hours without a refresh, and users should confirm availability/deadlines at the company site.
- Public board presence does not guarantee that a role has an open deadline, fits the user's degree, or applies to Winter 2027. Term/degree/deadline extraction is not implemented.
- Sources expose last successful fetch and latest failure in Discover. Samples are hidden by default and can be enabled with Include sample jobs; saved samples remain visible in Saved.

## Verified first run (2026-10-30)

Wealthsimple: 40 fetched / 1 accepted; Waabi: 94 / 3; Cohere: 122 / 6. Total: 256 fetched, 10 accepted. Applied twice; counts remained 1 / 3 / 6. Six pipeline tests, TypeScript and production build passed. Signed-in browser verification confirmed all 10 real postings render, Risk category and Wealthsimple keyword filters work, samples are hidden by default, and an official Wealthsimple application link opens the matching role.
