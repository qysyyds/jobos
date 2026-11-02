import {studyReasons,isInternship} from '../../src/lib/study-focus.mjs';
import {createHash} from 'node:crypto';
export const hash = value => createHash('sha256').update(value).digest('hex');
export function stableId(value){const h=hash(value);return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;}
export const sql = value => value == null ? 'null' : `'${String(value).replaceAll("'","''").replaceAll('\u0000','')}'`;
export function canadianLocation(raw){
 const locations=[typeof raw.location==='object'?raw.location?.name:raw.location,raw.categories?.location,...(raw.secondaryLocations??[]).map(x=>typeof x==='string'?x:x.location)];
 return locations.filter(x=>typeof x==='string').join(' / ');
}
export function isCanada(location){return /\b(canada|canadian|CAN|ontario|quebec|québec|british columbia|alberta|manitoba|saskatchewan|nova scotia|new brunswick|newfoundland|prince edward island|yukon|nunavut|northwest territories|toronto|waterloo|kitchener|ottawa|vancouver|montr[eé]al|calgary|edmonton|winnipeg|halifax|victoria|mississauga|markham|burnaby)\b/i.test(location);}
export function greenhouseLink(board,id){if(!/^[a-zA-Z0-9_-]+$/.test(board)||!/^\d+$/.test(String(id)))throw new Error('Invalid Greenhouse board or ID');return `https://job-boards.greenhouse.io/${board}/jobs/${id}`;}
export const fold = value => String(value).normalize('NFD').replace(/\p{Diacritic}/gu,'');
export function isStudent(title,type){return /\b(intern(ship)?|co[ -]?op|student|new grad(uate)?|graduate program|stagiaire|stage|étudiant[e]?|etudiant[e]?)\b/i.test(fold(`${title} ${type}`));}
export function targetRole(title,type){return isStudent(title,type)||(/\b(analyst[e]?|actuari[a-z]*|actuaire|data scientist|pricing|tarification|reserving|pension|retirement|quantitative|statistic[a-z]*|retraite)\b/i.test(fold(title))&&! /\b(senior|sr\.?|manager|director|staff|lead|principal[e]?|head|chief|directeur|directrice|gestionnaire|chef|conseiller|conseillère|expert)\b/i.test(fold(title)));}
function date(value){if(!value)return null;const d=new Date(value);return Number.isNaN(d.getTime())?null:d.toISOString();}
export function normalizeJob(company,raw,job,now){
 const location=canadianLocation(raw)||job.location||'';
 if(!job.jobId||!isCanada(location)||!targetRole(job.title,job.employmentType))return null;
 let url;try{url=new URL(job.applyUrl||job.jobUrl);}catch{return null;}
 let trusted=false;
 if(company.provider==='workday'){const [tenant,pod,site]=company.board.split('/');trusted=url.hostname===`${tenant}.${pod}.myworkdayjobs.com`&&url.pathname.startsWith(`/${site}/job/`);}
 else if(company.provider==='adp'){const [cid,ccId]=company.board.split('/');trusted=url.hostname==='workforcenow.adp.com'&&url.pathname==='/mascsr/default/mdf/recruitment/recruitment.html'&&url.searchParams.get('cid')===cid&&url.searchParams.get('ccId')===ccId&&/^\d+$/.test(url.searchParams.get('jobId')||'');}
 else if(company.provider==='html-ats'){trusted=url.hostname===company.board&&(company.htmlMode==='wtw'?/^\/jobs\/[^/]+$/.test(url.pathname):/^\/en\/job\//.test(url.pathname));}
 else if(company.provider==='sap-unify'){trusted=url.hostname===company.board&&/^\/job-invite\/\d+\/$/.test(url.pathname);}
 else if(company.provider==='ukg'){const [host,tenant,board]=company.board.split('/');trusted=url.hostname===host&&url.pathname===`/${tenant}/JobBoard/${board}/OpportunityDetail`&&/^[a-f0-9-]{36}$/.test(url.searchParams.get('opportunityId')||'');}
 else if(company.provider==='oracle'){const [host,site]=company.board.split('/');trusted=url.hostname===host&&url.pathname.startsWith(`/hcmUI/CandidateExperience/en/sites/${site}/job/`);}
 else if(company.provider==='greenhouse'){trusted=['job-boards.greenhouse.io','boards.greenhouse.io'].includes(url.hostname)&&url.pathname.startsWith(`/${company.board}/jobs/`);}
 else if(company.provider==='successfactors'){trusted=url.hostname===company.board&&/^\/(?:[a-zA-Z0-9_-]+\/)?job\//.test(url.pathname);}
 else if(company.provider==='jibe'){trusted=url.hostname===company.board&&url.pathname.startsWith('/jobs/');}
 else if(company.provider==='smartrecruiters'){trusted=url.hostname==='jobs.smartrecruiters.com'&&url.pathname.toLowerCase().startsWith(`/${company.board.toLowerCase()}/`);}
 else if(company.provider==='workable'){trusted=(url.hostname==='apply.workable.com'&&url.pathname.startsWith(`/${company.board}/`))||url.hostname===`${company.board}.workable.com`;}
 else if(company.provider==='recruitee'){trusted=url.hostname===`${company.board}.recruitee.com`&&url.pathname.startsWith('/o/');}
 else if(company.provider==='pinpoint'){trusted=url.hostname===`${company.board}.pinpointhq.com`&&url.pathname.includes('/postings/');}
 else{const host=company.provider==='ashby'?'jobs.ashbyhq.com':'jobs.lever.co';trusted=url.hostname===host&&url.pathname.startsWith(`/${company.board}/`);}
 if(url.protocol!=='https:'||!trusted)return null;
 const title=String(job.title).trim();
 if(company.studentOnly&&!isStudent(job.title,job.employmentType))return null;
 if(company.internshipsOnly&&!isInternship({title:job.title,employment_type:job.employmentType}))return null;
 if((company.relevantOnly||['pension-statistics','opportunity-discovery'].includes(company.scope))&&!studyReasons({title,description:job.description}).length)return null;
 const category=/pension|retirement|defined benefit|retraite/i.test(title)?'Pension':/actuar|actuaire/i.test(title)?'Actuarial':/risk|risque|safety/i.test(title)?'Risk':/data|machine learning|research/i.test(title)?'Data':/financ|capital|investment|pricing|tarification|reserving|ratings|credit research/i.test(title)?'Finance':'Other';
 const workplaceRaw=String(raw.workplaceType||raw.locationType||'').toLowerCase();
 const workplace=['hybrid','remote','onsite'].includes(workplaceRaw)?workplaceRaw:raw.isRemote===true?'remote':'unknown';
 const type=/co[ -]?op/i.test(title)?'co-op':/\b(intern(ship)?|student|stagiaire|stage|étudiant[e]?|etudiant[e]?)\b/i.test(`${title} ${job.employmentType}`)?'internship':/full[ -]?time|temps plein/i.test(job.employmentType||'')?'full-time':'unknown';
 const companyId=stableId(`company:${company.website}`),sourceId=stableId(`source:${company.provider}:${company.board}`);
 const fingerprint=hash(company.provider==='workday'?`${company.website}:workday:${job.jobId}`:`${company.provider}:${company.board}:${job.jobId}`);
 return {id:stableId(`job:${fingerprint}`),companyId,sourceId,externalId:String(job.jobId),title,location,category,workplace,employmentType:type,description:String(job.description||'').slice(0,16000),url:url.href,postedAt:date(raw.publishedAt??raw.createdAt??raw.first_published),now,fingerprint};
}
export function sourceSQL(company,jobs,now,error=null){
 const cid=stableId(`company:${company.website}`),sid=stableId(`source:${company.provider}:${company.board}`);
 const statements=[`insert into public.companies(id,name,website,career_url,industry) values (${sql(cid)},${sql(company.name)},${sql(company.website)},${sql(company.careerUrl)},${sql(company.industry??null)}) on conflict(id) do update set name=excluded.name,website=excluded.website,career_url=excluded.career_url,industry=coalesce(excluded.industry,companies.industry);`,
 `insert into public.job_sources(id,company_id,provider,board_key,career_url,last_checked_at,last_success_at,last_error) values (${sql(sid)},${sql(cid)},${sql(company.provider)},${sql(company.board)},${sql(company.careerUrl)},${sql(now)},${error?'null':sql(now)},${sql(error)}) on conflict(provider,board_key) do update set last_checked_at=excluded.last_checked_at,last_success_at=${error?'job_sources.last_success_at':'excluded.last_success_at'},last_error=excluded.last_error;`];
 if(error)return statements.join('\n');
 for(const j of jobs){statements.push(`insert into public.jobs(id,company_id,title,location,country_code,category,workplace,employment_type,description,apply_url,fingerprint,posted_at,ingested_at,last_seen_at,deadline_at,expires_at,is_active) values (${[j.id,cid,j.title,j.location,'CA',j.category,j.workplace,j.employmentType,j.description,j.url,j.fingerprint,j.postedAt,now,now,j.deadlineAt??null,j.deadlineAt??null].map(sql).join(',')},true) on conflict(id) do update set title=excluded.title,location=excluded.location,category=excluded.category,workplace=excluded.workplace,employment_type=excluded.employment_type,description=excluded.description,apply_url=excluded.apply_url,posted_at=excluded.posted_at,deadline_at=excluded.deadline_at,expires_at=excluded.expires_at,last_seen_at=excluded.last_seen_at,is_active=true;`);
 statements.push(`insert into public.job_source_records(source_id,external_id,job_id,source_url,last_seen_at) values ((select id from public.job_sources where provider=${sql(company.provider)} and board_key=${sql(company.board)}),${sql(j.externalId)},${sql(j.id)},${sql(j.url)},${sql(now)}) on conflict(source_id,external_id) do update set last_seen_at=excluded.last_seen_at,source_url=excluded.source_url;`);}
 // Do not expire missing jobs: zero/partial feeds must never close tracked jobs.
 return statements.join('\n');
}
