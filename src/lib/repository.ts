import type { Application, ApplicationEvent, Company, Folder, Job, ResumeVersion, SavedJob } from "@/types/domain";
/** Inject a Supabase implementation here when authentication and RLS are ready. */
export interface JobRepository {
 listJobs(): Promise<Job[]>;
 listCompanies(): Promise<Company[]>;
 listApplications(): Promise<Application[]>;
 listFolders(): Promise<Folder[]>;
 listSavedJobs(): Promise<SavedJob[]>;
 listResumeVersions(): Promise<ResumeVersion[]>;
 listApplicationEvents(applicationId: string): Promise<ApplicationEvent[]>;
}
