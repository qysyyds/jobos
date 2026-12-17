import {ROLE_CATEGORIES,SECTOR_LABELS,foldEmployerText} from './employer-taxonomy.mjs';
import {employerSources} from './employer-coverage.mjs';
export function buildEmployerIndex(directory,cohort,registry,links){const evidence=new Set(cohort.filter(e=>e.actuarialEmployerEvidence).map(e=>e.id));return directory.map(e=>({...e,actuarial:evidence.has(e.id),sourceKeys:employerSources(e,registry,links).map(s=>`${s.provider}:${s.board}`)}));}
export function resolveCompanyTaxonomy(company,index,sources){const keys=new Set(sources.filter(s=>s.company_id===company.id).map(s=>`${s.provider}:${s.board_key}`));const direct=index.filter(e=>[e.name,...e.aliases].some(n=>foldEmployerText(n)===foldEmployerText(company.name)));const entries=direct.length?direct:index.filter(e=>e.sourceKeys.some(k=>keys.has(k)));return {name:company.name,affiliation:entries.some(e=>e.actuarial)?'actuarial':'other',sectors:[...new Set(entries.map(e=>e.sector))],shared:!direct.length&&entries.length>0,matched:entries.length>0};}
// Actual title/category signals only; company recruiting interests and benefits
// boilerplate do not turn every role at an insurer into an actuarial/pension job.
export function jobRoleIds(job){const text=`${job.title} ${job.category||''}`;return ROLE_CATEGORIES.filter(r=>r.pattern.test(text)).map(r=>r.id);}
export function matchesDiscoverTaxonomy(job,company,filters){
 if(filters.affiliation!=='all'&&company.affiliation!==filters.affiliation)return false;
 if(filters.sector==='unmatched'?company.sectors.length>0:filters.sector!=='all'&&!company.sectors.includes(filters.sector))return false;
 const ids=jobRoleIds(job);if(filters.role==='unclassified'?ids.length>0:filters.role!=='all'&&!ids.includes(filters.role))return false;
 const haystack=[job.title,company.name,job.location,...company.sectors.map(s=>SECTOR_LABELS[s]||s),...ROLE_CATEGORIES.filter(r=>ids.includes(r.id)).map(r=>r.label)].join(' ');
 return foldEmployerText(haystack).includes(foldEmployerText(filters.query.trim()));
}
