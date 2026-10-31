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
