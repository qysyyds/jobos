export type ID = string;
export type ISODateTime = string;
export type ApplicationStatus = "draft" | "applied" | "screening" | "assessment" | "interview" | "offer" | "rejected" | "withdrawn";
export interface Company { id: ID; name: string; website: string | null; logoUrl: string | null; }
export interface Job { id: ID; companyId: ID; title: string; location: string; countryCode: string; workplace: "remote" | "hybrid" | "onsite" | "unknown"; employmentType: "internship" | "co-op" | "full-time" | "part-time" | "contract"; description: string; applyUrl: string; source: string; sourceId: string; postedAt: ISODateTime | null; ingestedAt: ISODateTime; expiresAt: ISODateTime | null; }
export interface Folder { id: ID; userId: ID; name: string; color: string; createdAt: ISODateTime; }
export interface SavedJob { userId: ID; jobId: ID; folderId: ID | null; savedAt: ISODateTime; }
export interface ResumeVersion { id: ID; userId: ID; name: string; storagePath: string; version: number; createdAt: ISODateTime; }
export interface Application { id: ID; userId: ID; jobId: ID; resumeVersionId: ID | null; status: ApplicationStatus; appliedAt: ISODateTime | null; notes: string; createdAt: ISODateTime; updatedAt: ISODateTime; }
export interface ApplicationEvent { id: ID; applicationId: ID; userId: ID; type: "created" | "status_changed" | "note_added" | "resume_changed"; fromStatus: ApplicationStatus | null; toStatus: ApplicationStatus | null; note: string | null; occurredAt: ISODateTime; }
