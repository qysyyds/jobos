export const SECTOR_LABELS: Record<string,string>;
export const ROLE_CATEGORIES: {id:string;label:string;pattern:RegExp}[];
type EmployerTaxonomy={name:string;aliases:string[];sector:string;roles:string};
export function foldEmployerText(value:string):string;
export function employerRoleIds(employer:EmployerTaxonomy):string[];
export function matchesEmployerTaxonomy(employer:EmployerTaxonomy,filters:{affiliation:string;sector:string;role:string;query:string},hasActuarialEvidence:boolean):boolean;
