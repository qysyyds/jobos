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

## Pension and actuarial/statistics expansion

Seven more Workday sources: OMERS, Ontario Teachers’ Pension Plan, HOOPP, PSP Investments, BCI, IMCO and TELUS Health (LifeWorks). These sources have `scope: pension-statistics` and an industry tag. New-source jobs must contain a relevant role title or a relevant degree requirement, rather than merely mentioning a pension in the benefits package. BCI currently yields zero matching roles; successful connectivity is not the same as having matching internships.

```sh
pnpm jobs:fetch --scope pension-statistics
```

Source reads run in bounded batches of three, sharing the same adapters. `latest-batches.json` contains structured records for direct sync. These files contain public jobs and are ignored by Git.

### Direct database sync (prepared, credential setup pending)

Put `SUPABASE_SECRET_KEY` in the ignored local `.env.local`, using a Supabase server secret or legacy service-role key. Never use `NEXT_PUBLIC_` for this variable or paste it into chat. Then:

```sh
pnpm jobs:sync --scope pension-statistics
# Or sync every configured board:
pnpm jobs:sync
```

The command validates configuration, fetches boards, upserts companies/jobs/source records and records per-source success/failure. It preserves first-ingested timestamps and existing job IDs/user application references. A source's success timestamp advances only after all its writes complete. Unlike the SQL Editor fallback, REST sync is NOT one database transaction: a failed run may have partially updated catalog rows; rerun safely to finish, and the source remains marked failed. No jobs are deleted or closed because of a failed/missing response.

The missing/publishable-key guard has been tested. Live direct writes have NOT been tested because no server secret is configured. No scheduler or public refresh endpoint is enabled. Browser SQL import remains a fallback for this first batch.

Discover now has Pension employers and Actuarial / statistics internships checkboxes, Pension classification, and visible keyword/degree-based relevance reasons. This is transparent heuristic filtering, not an AI fit score or a guarantee of academic/term/work-authorization eligibility.

WTW and Aon example internship URLs found in web search returned 404 on a live fetch (WTW still embedded stale JSON-LD). They were not ingested. Mercer and broader consultancy adapters remain unimplemented.

### Verified pension run (2026-10-30)

Seven new sources fetched successfully: OMERS 4 accepted, Ontario Teachers’ 2, HOOPP 3, PSP 4, BCI 0, IMCO 6, TELUS Health 26. Total new rows: 45; database audit confirmed 132 real jobs overall, 45 pension-source roles, 9 pension-source internships. Signed-in browser verification confirmed the combined Pension employers + Actuarial / statistics internships filters display those 9 internships with relevance reasons. Twenty-two ingestion tests, TypeScript and production build passed. Direct REST sync remains unverified/disabled until a server-only key is supplied locally.

### Real-write acceptance command

After configuring the server-only key locally:

```sh
pnpm jobs:verify-sync --scope pension-statistics
```

This snapshots catalog IDs/first-ingested times and personal record counts, performs a fresh fetch/direct sync, replays the exact generated batch once (no second upstream fetch), and checks stable records, unique fingerprints and unchanged personal counts. The sanitized result is saved to `work/ingestion/sync-verification.json`. `jobs:sync --reuse` only accepts a batch fetched within the last hour. No real-write acceptance is claimed until that command completes successfully with the configured project.

## Cloud schedule (GitHub Actions)

`.github/workflows/sync-jobs.yml` runs every six hours at minute 17 UTC
(00:17, 06:17, 12:17, 18:17) and supports manual **Run workflow**.
All registered boards are synced; overlapping runs are serialized. The job has
read-only repository permissions and a 30-minute timeout. Failed sources make
the run fail while keeping their previous successful checkpoint.

Setup: push this workflow to the default branch, then add repository Actions
secret `SUPABASE_SECRET_KEY` containing the server key. No `.env.local` file is
uploaded or needed in CI; the sync script reads the runner environment directly.
Go to Actions → Sync jobs → Run workflow and check for a green completed run
before treating the cloud schedule as verified. GitHub schedules can be delayed;
public repository schedules may be disabled after 60 days without activity.
Local real-write/replay verification passed on 2026-10-30; this does not verify CI.


## Opportunity-discovery source expansion (October 30, 2026, Toronto)

Added RBC Early Talent, TD, CPP Investments and S&P Global using the shared
Workday adapter. All have `scope: opportunity-discovery` and `studentOnly: true`.
The listing prefilter only requests student/new-grad details for these boards;
normalization also requires student status and a relevant title/degree reason.
Existing boards keep their prior inclusion rules. Canada-only filtering remains.

Verified four boards successfully: RBC 13 fetched/0 accepted, TD 952/0,
CPP 33/1, S&P 12/1. Direct writes added two rows (146 to 148 including samples).
Identical replay preserved IDs, first-ingested timestamps, source checkpoints,
unique fingerprints and personal record counts. These are two catalog discoveries,
not two personally eligible recommendations: CPP's current role explicitly requires
PhD study; S&P's Ratings Analytical Intern requires penultimate-year undergraduate
status and local work authorization. RBC and TD yielded no current accepted roles.
Search-engine historical postings were not imported as active vacancies.

Cards now surface conservative explicit PhD/penultimate-year and title-based term
signals; absence of a warning is not evidence of eligibility. User profiles do not
currently drive ingestion or ranking. No LLM, US ingestion or automatic application
submission was added. These four boards join the six-hour cloud workflow after the
registry changes are pushed; local direct-write validation is not a cloud run.
24 ingestion tests, TypeScript and production build passed.


## Scaled Canadian coverage

200 additional verified sources are recorded in `canada-scale-validation.json`.
225 employer identities / 226 boards are configured. See ../employers/README.md
for provenance, original-directory vs additional-employer coverage and live-write
results. The 200 feeds currently yielded eight accepted internships, not 200
current suitable vacancies. New sources require internship status plus related
role/degree evidence. Profiles do not yet control collection or ranking.

Use `--shard INDEX/TOTAL` with fetch, sync or verify-sync for a stable partition.
Each shard uses its own `work/ingestion/shard-INDEX-of-TOTAL` directory. The cloud
workflow runs ten shards with at most three parallel runners. For a just-fetched,
reviewed payload, `jobs:verify-sync --reuse-first --scope canada-scale` validates
two writes of the same payload instead of refetching every board. The one-hour
freshness guard still applies. Checkpoint comparison uses timestamp instants,
accepting PostgreSQL's +00:00 and JavaScript's Z as the same time.


Greenhouse custom-domain application URLs are converted to the verified board's
canonical numeric posting URL before normalization. This fixes dropped Stripe,
Lyft and other roles without broadly accepting arbitrary application domains.
Use `--provider greenhouse` to validate/refetch only the affected provider.
The follow-up 61-board write/replay acceptance added 10 rows; 18 internships have
been added in this 200-employer expansion overall. No existing records were deleted.


## Original actuarial cohort

`--scope original-actuarial` selects the six newly added original-directory
employers. iCIMS/Jibe powers Aon/Gallagher; server-rendered SAP SuccessFactors
powers Wawanesa/Swiss Re/Zurich. Public list/detail schemas and complete pagination
are required; maintenance pages and pagination failures are not reported as empty
successes. Jibe's external=false does not mean closed; explicit public/searchable/
applyable signals are checked. Standard public job URLs avoid login-only apply
links. SAP country microdata is normalized to Canada. New sources still require
Canadian, student/internship and relevant role/degree evidence.

PwC Global Campus has no Canada facet in its current response. Only its new
entry uses explicit actuarial/actuariat/pension/retirement search terms, followed
by the normal Canada filter. Existing Workday sources retain the unfiltered
search behavior and their original registry entries. All six boards passed live
writes/replay; current matching counts are Aon 2, Swiss Re 1, others 0. School term
and academic requirements remain to be checked per posting.

## Original actuarial follow-up (November 1, 2026, Toronto)

PartnerRe and CMHC added using the existing SuccessFactors adapter, scope `original-actuarial-next`. All previous 232 source entries preserved exactly. Live reads: PartnerRe 40 fetched / 1 accepted; CMHC 58 / 0. Real-write and identical replay verified one new job (177 to 178), stable existing IDs/first-ingested dates and unchanged personal records. Original-directory coverage is now 75/288; CIA-evidenced coverage 32/85. Current role eligibility and term must be checked separately. Registry changes must be pushed before the cloud schedule includes these boards.

## Oracle actuarial expansion (November 1, 2026, Toronto)

Added Chubb, WSIB, Definity and Canada Life from the original directory. A shared public Oracle Candidate Experience adapter checks numeric requisition identity, exact host/site, complete pagination, external descriptions and posting dates. Canada Life reuses SuccessFactors. Prior registry entries are unchanged. Verified results: Chubb 749/0; WSIB 8/0; Definity 57/4; Canada Life 84/0 (fetched/accepted). Four Definity internships were inserted, including actuarial Winter and Summer 2027 roles; suitability still needs per-role review. Final fresh sync/replay passed, preserving existing IDs and personal records. SCOR was investigated but not registered: its API advertises 194 results and returns 193 unique, so completeness is not proven. Original coverage now 82/288, CIA-evidenced coverage 39/85. No separate Oracle package or private employer credentials were added.

## Remaining actuarial cohort batch (November 1, 2026, Toronto)

All 46 previously unmatched CIA-evidenced entries were audited; this is **not** a claim that all 46 were integrated. Eleven new source configurations passed real public reads, database writes, and identical replay: Deloitte, Bombardier, Lussier, Co-operators, FSRA, Pacific Life Re, Northbridge, ICBC, WTW, Munich Re and SCOR. Prior registry entries remain byte-for-byte equivalent as parsed objects.

SAP Unify and UKG have new public-list/detail adapters. SAP counts indexed rows separately from unique requisitions and follows every page; stable `/job-invite/ID/` links handle titles containing slashes. UKG extracts embedded JSON without evaluating JavaScript. WTW HTML and Munich Re's Radancy group search require result counts, complete pagination, same-host links and structured job locations/descriptions. The Munich Re feed spans its group careers site rather than only one business unit. Date fields are not invented. New sources retain student/internship/relevance gates. One new WTW Canada 2027 broking-placement internship was inserted; no personal term/qualification guarantee is made.

SCOR's global count mismatch was resolved for this source by using the official `location=Canada` finder. Its Canadian listing is complete and the normal Canadian detail check still applies. Existing Oracle sources keep their previous unfiltered request behavior.

TELUS Health's existing LifeWorks board was explicitly mapped to its directory identity. Mercer, Guy Carpenter and Oliver Wyman map to the already-integrated shared MMC board, which was reread live (57 Canadian listings). These are **not new boards or brand-segregated feeds**. Postings retain the existing shared employer label. Blue Cross's umbrella entry is not marked fully covered merely because Ontario/Medavie feeds exist.

Current progress: 97/288 original entries covered, 54/85 CIA-evidenced entries covered, including three MMC shared-board brands. Of this task's 46 entries: 11 new feeds, one existing-name correction, three existing shared-board mappings, **31 still unintegrated**. `scripts/employers/remaining-actuarial-report.json` records each employer's actual status and evidence. Some still need custom adapters; they must not be described as externally blocked or complete. ADP public reads currently return 404; four original website entry checks returned 403; evergreen co-op descriptions are not imported as confirmed current requisitions.

### ADP follow-up and corrected final totals

Individual ADP checks confirmed that Eckler's 404 could not be generalized to other tenants. Empire Life (48 listings), ivari (14) and UV Insurance (2) each have a working public ADP feed and passed real write/replay, currently with zero matching internships. The ADP adapter follows server page limits, checks tenant/center and detail IDs, rejects internal-only postings, and uses PostingDate rather than CurrentServerDateTime. It does not require private ADP credentials. Eckler remains unresolved.

Final totals for this task: **14 new verified source configurations; one existing-name correction; three existing shared-group brands; 28 of the original 46 remain unintegrated.** Overall original coverage is 100/288; CIA-evidenced coverage 57/85, including three shared MMC brands. This does not fulfill complete 85/85 integration. The 28 remaining entries include 16 still needing custom adapter development and are not all external access blockers.

Replay now compares only the selected payload's job/source snapshots, since unrelated cloud refreshes otherwise produce false failures. All pre-existing job IDs/first-ingested times, personal record counts and global fingerprint uniqueness are still checked. A concurrency regression test verifies that selected changes still fail comparison.

## Other-twelve entry recheck (no new adapter development)

User deferred the original sixteen custom-adapter tasks. Rechecking the other twelve found three working existing-adapter registrations: AMF (Workday, 5 fetched/0 accepted), Alberta Blue Cross (Workday, 23/0), Saskatchewan Blue Cross (UKG, 6/0). All passed real writes/replay. Existing source entries were preserved. No new collector code was added.

AMF increases CIA-evidenced coverage from 57 to 58/85. The two provincial Blue Cross entries increase original-cohort coverage to 103/288, but do not mark the Blue Cross umbrella complete. Ontario/Medavie remain intact; Manitoba Dayforce and other provincial surfaces are separate coverage. Zero new matching jobs were inserted in this recheck.

`other-twelve-recheck.json` records all twelve outcomes. Air Canada's recruiting site and Retraite Quebec's correct careers/student pages are accessible but need unsupported adapters; deferred. Normandin Beaudry has an official indexed Toronto internship for Winter/Summer/Fall 2027, retained as a manual link rather than claiming automated synchronization. Eckler's ADP route remains 404. The original sixteen deferred tasks were not developed.
