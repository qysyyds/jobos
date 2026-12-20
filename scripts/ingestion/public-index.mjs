import {normalizeJob,isCanada} from './pipeline.mjs';
import {workdayBoard} from './workday.mjs';
const feeds=[
 ['Frogg','https://raw.githubusercontent.com/seun-ipaye/frogg-canadian-internships/main/listings.json'],
 ['Simplify','https://raw.githubusercontent.com/SimplifyJobs/Summer2027-Internships/dev/.github/scripts/listings.json']
];
export function indexJobs(company,rows,now){
 const {origin}=workdayBoard(company.board),out=new Map();
 for(const r of rows){
  if(!r||typeof r!=='object')continue;
  const simple=Array.isArray(r.locations);
  if(simple?(!r.active||!r.is_visible):r.status!=='open'||r.date_closed)continue;
  const location=simple?r.locations.find(x=>isCanada(x)):r.location;
  const term=simple?r.terms?.find?.(x=>/^(Summer|Winter) 2027$/.test(x)):r.term;
  const title=simple?r.title:r.role;
  const posted=simple?r.date_posted*1000:Date.parse(r.date_posted);
  const age=Date.parse(now)-posted;
  if(!Number.isFinite(age)||age< -86400000||age>30*86400000||!isCanada(location)||!(/^(Winter|Summer) 2027$/.test(term)))continue;
  if(typeof title!=='string'||title.length>240||!/intern\b|internship|co[- ]?op|student|stagiaire/i.test(title))continue;
  let u;try{u=new URL(simple?r.url:r.link)}catch{continue}
  if(u.origin!==origin||u.username||u.password)continue;
  const m=u.pathname.match(/^\/(?:en-CA\/|en-US\/)?([-a-z0-9_]+)(\/job\/[^?#]+_([a-z0-9]+(?:-[0-9]{4,})?)(?:-\d{1,2})?)$/i);
  if(!m||/private|privileged/i.test(m[1])||/%2f|%5c|%2e/i.test(m[2]))continue;
  const [,site,path,id]=m;
  if(!/\d{4}/.test(id)||out.has(id))continue;
  const board=company.board.split('/').slice(0,2).concat(site).join('/');
  const j=normalizeJob({...company,board},{location,publishedAt:new Date(posted).toISOString()},
   {title:title.includes(term)?title:title+' · '+term,location,jobId:id,employmentType:'internship',
   description:'[Index] '+(simple?'Simplify':'Frogg')+' · 第三方实习索引，开放状态和截止日请在雇主官网核实。',applyUrl:origin+'/'+site+path},now);
  if(j)out.set(id,j);
 }
 return [...out.values()];
}
let cached;
export function loadIndex(){
 return cached??=Promise.allSettled(feeds.map(async ([name,url])=>{
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(name+' HTTP '+response.status);
  const rows=await response.json();
  if(!Array.isArray(rows)||!rows.length)throw Error(name+' invalid index');
  return rows;
 })).then(results=>{
  for(const r of results)if(r.status==='rejected')console.warn('Index unavailable:',r.reason.message);
  return results.flatMap(r=>r.status==='fulfilled'?r.value:[]);
 });
}

export function accessIssue(company,error){
 return company.provider==='workday'&&/^Workday HTTP (429|403)\b/.test(error)
  || company.provider==='jibe'&&(error.startsWith('Jibe connection unavailable after 3 attempts:')||error.startsWith('Jibe redirected to unavailable careers page:'))
  || company.provider==='ukg'&&/^UKG HTTP 403\b/.test(error);
}
export async function saveLeads(db,company,companyId,stamp){
 if(company.provider!=='workday')return 0;
 const leads=indexJobs(company,await loadIndex(),stamp);
 if(!leads.length)return 0;
 const {data:previous}=await db.from('jobs').select('id,apply_url,description,deadline_at,is_active')
  .eq('company_id',companyId).throwOnError();
 let count=0;
 for(const j of leads){
  const short=j.externalId.replace(/^R-/,'');
  const old=previous.find(x=>x.id===j.id||x.apply_url.includes(j.externalId)||x.apply_url.includes('R'+short+'EXTERNAL'));
  if(old&&(!old.is_active||old.deadline_at||old.id!==j.id||!old.description.startsWith('[Index]')))continue;
  const expires_at=new Date(Math.min(Date.parse(stamp)+72*3600000,Date.parse(j.postedAt)+31*86400000)).toISOString();
  const dates={last_seen_at:stamp,expires_at};
  if(old)await db.from('jobs').update(dates).eq('id',j.id).like('description','[Index]%').throwOnError();
  else await db.from('jobs').upsert({...dates,id:j.id,company_id:companyId,title:j.title,location:j.location,
   category:j.category,employment_type:j.employmentType,description:j.description,apply_url:j.url,
   fingerprint:j.fingerprint,posted_at:j.postedAt},{onConflict:'id',ignoreDuplicates:true}).throwOnError();
  count++;
 }
 return count;
}
