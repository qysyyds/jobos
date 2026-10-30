# Open-source reuse: current status and candidates

- **Already installed:** https://github.com/rishilahoti/ats-jobs — pinned npm 0.1.3, MIT. Used for public ATS fetching/normalization. Custom Workday listing/detail handling supplies full paging and detail fields omitted by the package.
- **Candidate, not installed:** https://github.com/speedyapply/JobSpy — Python library with keyword/location searches over aggregators such as LinkedIn and Indeed, including Canadian searches. This can supply broad discovery alongside official employer boards; it is not an official Workday API and upstream rate limits still apply. Needs a separate Python ingestion worker and result mapping to JobOS.
- **Candidate, not integrated:** https://github.com/haoawake/career-radar — project documentation describes a company registry, discovery scripts, platform connectors, resumable sync and posting lifecycle. It targets US technology jobs and uses Cloudflare/D1; it is not a drop-in Supabase module. Source implementation, license and suitability must be audited before code is copied. No code from this project has been imported.

There is no claim that installing one repository supplies complete, current Canadian pension/actuarial internship coverage. The intended architecture is reusable collection/discovery components → Canada + study-area filters → shared Supabase catalog → existing JobOS UI.
