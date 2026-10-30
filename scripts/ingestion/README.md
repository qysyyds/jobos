# Public ATS ingestion: first live catalog

## Dependency identity

Pinned npm dependency `ats-jobs@0.1.3` resolves to https://github.com/rishilahoti/ats-jobs (MIT, Rishi Lahoti). This is a DIFFERENT project from https://github.com/shunsukefuruyama/ats-jobs discussed earlier. The latter's `fetchCompany` API and 12-provider claims do not describe the npm package installed here. This adapter uses the installed package's `fetchBoard` and `normalize` exports. The registry now supports Ashby, Lever, Greenhouse and Workday. Insurance sources include Manulife, Sun Life (experienced + campus), Intact, Aviva Canada, Beneva, iA Financial Group and Gore Mutual. Definity, Canada Life, reinsurers and actuarial consultancies are not yet integrated.

Raw locations, secondary locations, workplace mode and publication dates are retained separately because upstream normalization collapses locations and substitutes the current time for missing publication dates. Unknown publication dates stay null in JobOS.

## Refresh

```sh
pnpm jobs:fetch
```

This reads the configured public boards in `companies.json` and writes:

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


## Insurance source expansion

The Workday adapter reads the public JSON API with the Canada country facet when available, follows all pages and reads target-role details. It uses the first-page total only; subsequent totals can be zero. Short final pages end pagination, and repeated pages or the 100-page safety cap fail the source instead of reporting false success. The installed ats-jobs Workday normalizer is reused; custom listing/detail reads avoid its 200-job cap and missing detail data.

Full descriptions, extra locations, real start dates and source requisition IDs are retained. Closed/unposted postings and explicitly past-deadline jobs are skipped. Date-only deadlines are stored at 23:59:59 UTC on that date and displayed as dates with a reminder to confirm on the company site. Missing/replaced jobs still are not auto-expired. Workday country facets can include mixed-country jobs; the detail-location filter still runs.

Workday jobs use company + requisition identity so the same Sun Life requisition on the campus and experienced boards shares one job with multiple source records. Other providers retain the previous source identity. French actuarial/student titles and accented senior markers are supported. Company filtering in Discover makes the expanded catalog easier to navigate.

## Insurance expansion verification (2026-10-30)

All 11 boards fetched successfully. Added 77 jobs from seven insurers: Manulife 17, Sun Life 17 (12 experienced + 5 campus), Intact 16, Aviva Canada 6, Beneva 2, iA Financial Group 16, Gore Mutual 3. Together with the previous 10 listings, Supabase contains 87 real jobs, including 9 classified Actuarial. Some are experienced/specialist roles; no personal suitability claim is made.

Seventeen ingestion regression tests, TypeScript and production build passed. Database counts were checked by company/category. Signed-in browser verification confirmed Actuarial filtering and the Intact company filter. An Intact Actuarial Analyst link was opened and matched the official role/requisition R154306.
