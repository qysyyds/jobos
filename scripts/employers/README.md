# Canadian potential employer directory

Data: `src/data/employers-ca.json`; UI: `/employers`.
Reviewed October 30, 2026 (America/Toronto).

288 candidate employer/brand/public-organization entries across seven sectors.
This is a broad working directory, not an exhaustive census of Canadian employers,
not a list of current internships, and not a claim of personal eligibility.
The core comes from the CIA public employer directory; supplemental adjacent
employers link to their official sites. Generic sector search terms are editorial
suggestions, not verified vacancies or claims that every employer hires every role.

RSA and CUMIS were consolidated under Intact and Co-operators; Economical is
listed as Definity and Buck under Gallagher. Some groups retain distinct operating
brands, so the count is not an independent legal-entity count. Each entry has its
source and evidence type. Legacy source names remain aliases where appropriate.
Government program links are channels, not employer or pending-job counts.

HTTP website and career-link checks use ordinary HTTPS without login or TLS
bypass. Reachable means an HTTP success, not verified vacancy availability.
Blocked and unresolved links remain visibly marked. Career links are either
source-provided or extracted from official navigation. A timestamp records each
check. Recheck career links with `node scripts/employers/check-career-links.mjs`;
review data changes before committing. No scheduled directory crawl is enabled.

25 employers / 26 boards are configured in the independent ingestion registry.
The UI derives that status from `scripts/ingestion/companies.json`; it is not a
claim that every board has current matching roles. The other candidates are
Directory only and are not silently added to the jobs table.

New boards: BMO Campus, CIBC Campus, Desjardins and Allstate. All four public
Workday endpoints and full Canada listing reads succeeded. This run accepted
0 / 8 / 0 / 0 student-related roles. Live sync added eight CIBC jobs (148→156,
including sample rows); identical replay did not add rows or change existing IDs,
first-ingested timestamps or personal-record counts. Work term, language and
academic requirements still need individual review. New registry sources join
cloud schedules only once this commit is pushed to the default branch.


## 200 additional sources (October 30, 2026 Toronto)

200 additional unique employer identities / boards passed full public reads,
server writes and identical replay. The registry now has 225 employer identities
and 226 boards; the directory now contains 446 entries. Of the new integrations,
42 were existing directory entries; 158 are additional employers with Canadian
vacancies independently observed in their public ATS. This does not mean that
200 of the original directory-only employers were connected. The remaining
original directory entries are still honestly labelled Directory only.

Candidates: 263 original directory-only sites were explored (four-page bound),
and public employer/ATS URL facts from career-radar were independently probed.
The discovery leads were US-oriented; their US facets were discarded and Canada
coverage rechecked. 629 compatible public board candidates were probed; 224 had
current Canadian listings. Full reads of 240 staged candidates succeeded; 200
unique employer/board identities were selected, prioritizing original-directory
coverage and currently accepted student roles. Generic data/quantitative employers
are included, not just insurers or actuarial firms. No blanket individual eligibility
claim is made; some feeds currently return zero suitable internships.

The pinned ats-jobs MIT implementation continues to supply hosted-board reads
and normalization. No code from career-radar was imported; its public URL facts
were discovery leads, not a substitute for live validation. Per-source evidence,
fetched/accepted counts and verification timestamps are in
`scripts/ingestion/canada-scale-validation.json`.

Providers added: Workday 131, Workable 3, Ashby 4, Lever 1, Greenhouse 61.
SmartRecruiters pagination/detail support is implemented and tested but no
SmartRecruiters board is counted in this 200-source batch. Recruitee/Pinpoint
trust rules are supported but no such board is counted either.

Full-read validation and replay added eight internship rows (156→164 including
sample rows). Existing IDs, first-ingested times and personal record counts were
preserved; all 200 source success checkpoints were read back and verified.
Some accepted roles explicitly require PhD study or 12/16-month terms; these are
flagged and are not counted as personally eligible January–August recommendations.
New-grad full-time roles and obvious data-centre hardware false matches are
excluded from the new sources. No old jobs are deleted or auto-expired.

Cloud sync partitions all sources into ten stable hash shards, at most three
runners in parallel, with isolated output paths and independent source failures.
The six-hour schedule and read-only repository token permissions remain.
`node scripts/employers/discover-boards.mjs` can rerun official-page discovery;
it writes only ignored audit files and does not auto-enable sources.


### Canonical Greenhouse link correction

A follow-up live check found that custom domains (notably Stripe) were rejected
by the previous apply-link allowlist. Greenhouse entries now use the standard
employer-board + numeric posting-ID URL. Its employer redirect was live-verified
on Stripe Data Analyst Intern; arbitrary external hosts are still not allowed.
The affected 61 new Greenhouse boards were fully refetched and replay-verified:
10 additional internships were written (164→174 including samples). This makes
18 accepted internship rows from this expansion overall, not 18 personally eligible
roles. Explicit PhD, master's-title and over-eight-month signals are shown.

The first cloud full-registry acceptance succeeded on all ten shards in 3m46s:
https://github.com/qysyyds/jobos/actions/runs/41152610216 (commit 1d841ac).
32 tests, TypeScript and production build passed after the correction.

## Full original-cohort entry audit (November 1, 2026, Toronto)

Run `node scripts/employers/audit-original.mjs` to check all 288 original entries, prioritizing CIA-evidenced actuarial employers. This is a public entry-point audit, not a feed acceptance test. Detailed career links are saved under ignored work/employer-audit; sanitized status is in original-cohort-audit.json. Current registry: 78/288 original employers, including 35/85 CIA-evidenced employers. 180 remaining employers have at least one accessible entry page; 30 entry checks failed (not proof ingestion is impossible). Scotiabank, EY and KPMG passed live writes/replay with zero current matching internships. Existing source configurations were preserved. Deloitte/Bombardier use SAP Unify and need a separate listing adapter; ADP, UKG, Oracle and Taleo remain distinct integration work.

## Remaining 46 actuarial entries

`audit-actuarial-remaining.mjs` preserves a five-page-per-employer public-entry audit under ignored work/actuarial-remaining. The sanitized `remaining-actuarial-report.json` distinguishes 11 newly verified feeds, one name mismatch, three shared-feed brands and 31 unresolved integrations. Names are matched by exact identity or explicit `src/data/employer-source-links.json`, never fuzzy similarity. Frozen original-cohort membership is unchanged. Shared coverage does not count as an additional independent board. Current original coverage is 97/288; CIA-evidenced coverage 54/85 (three shared MMC brands included).

ADP follow-up: final totals supersede the earlier batch snapshot above. 14 new feeds + one name correction + three shared mappings resolve 18 of the original 46 entries. 28 remain unintegrated. Current coverage: 100/288 original entries, 57/85 CIA-evidenced entries (three shared MMC brands included). The per-employer report and exported CSV distinguish custom development work from proven access failures.

## Employer directory classification and references

`/employers` now combines three independent filters: CIA-evidenced affiliation vs other/unverified entries, seven existing company sectors, and ten potential role directions. Role labels come only from existing `roles` keywords via `src/lib/employer-taxonomy.mjs`; they do not assert current vacancies or eligibility. Other/unverified does not mean confirmed absence of actuarial work. Filters update company counts, reset pagination, retain source coverage and original-cohort scope, and export the selected companies with classifications and evidence URLs.

`/employers/references` publishes the audited 85-entry CIA name mapping as a native table, with CIA-original names and per-row source links. The directory also links the CIA list and official Gallagher/Buck, Definity/Economical, Intact/RSA and CUMIS/Co-operators evidence. No source registry or personal records changed in this UI update.
