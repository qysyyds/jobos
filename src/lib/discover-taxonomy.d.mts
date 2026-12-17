export type EmployerIndexEntry={id:string;name:string;aliases:string[];sector:string;roles:string;actuarial:boolean;sourceKeys:string[]};
export type CompanyTaxonomy={name:string;affiliation:string;sectors:string[];shared:boolean;matched:boolean};
export function buildEmployerIndex(directory:{id:string;name:string;aliases:string[];sector:string;roles:string}[],cohort:{id:string;actuarialEmployerEvidence:boolean}[],registry:{name:string;provider:string;board:string}[],links:{employerId:string;provider:string;board:string}[]):EmployerIndexEntry[];
export function resolveCompanyTaxonomy(company:{id:string;name:string},index:EmployerIndexEntry[],sources:{company_id:string;provider:string;board_key:string}[]):CompanyTaxonomy;
export function jobRoleIds(job:{title:string;category:string|null}):string[];
export function matchesDiscoverTaxonomy(job:{title:string;category:string|null;location:string},company:CompanyTaxonomy,filters:{affiliation:string;sector:string;role:string;query:string}):boolean;
