export type FocusJob = {title:string; description?:string; employment_type?:string};
export function studyReasons(job:FocusJob): string[];
export function isInternship(job:FocusJob): boolean;
export function isStudyInternship(job:FocusJob): boolean;

export function qualificationSignals(job:FocusJob): string[];
