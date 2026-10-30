import type { Company, Job } from "@/types/domain";
/** Implement this boundary with ats-jobs in the next milestone. No scheduled ingestion runs yet. */
export interface JobSource { name: string; fetchJobs(): Promise<{ company: Company; jobs: Job[] }[]>; }
export function sourceKey(job: Pick<Job, "source" | "sourceId">): string { return `${job.source}:${job.sourceId}`; }
