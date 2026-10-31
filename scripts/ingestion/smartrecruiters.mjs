import {createRequire} from 'node:module';
import {isCanada,isStudent,targetRole} from './pipeline.mjs';
const sanitize=createRequire(import.meta.url)('sanitize-html');
async function request(url){
 const r=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw new Error(`SmartRecruiters HTTP ${r.status}`);
 return r.json();
}
export async function collectSmartPages(fetchPage){
 const jobs=[],seen=new Set();let total=null;
 for(let offset=0;offset<10000;offset+=100){
  const d=await fetchPage(offset);
  if(!Array.isArray(d.content))throw new Error('Invalid SmartRecruiters page');
  if(offset===0&&Number.isFinite(d.totalFound))total=d.totalFound;
  const before=jobs.length;
  for(const j of d.content){if(!j.id)throw new Error('Missing SmartRecruiters ID');if(!seen.has(j.id)){seen.add(j.id);jobs.push(j);}}
  if(d.content.length<100||(total!==null&&jobs.length>=total))return jobs;
  if(jobs.length===before)throw new Error('SmartRecruiters repeated page');
 }
 throw new Error('SmartRecruiters pagination safety cap');
}
export async function fetchSmartRecruiters(company){
 if(!/^[a-zA-Z0-9_-]+$/.test(company.board))throw new Error('Invalid SmartRecruiters board');
 const root=`https://api.smartrecruiters.com/v1/companies/${company.board}/postings`;
 const list=await collectSmartPages(offset=>request(`${root}?limit=100&offset=${offset}&country=ca`));
 const entries=[];let closed=0;
 for(const j of list){
  if(!((j.location?.country||'').toLowerCase()==='ca'||isCanada(j.location?.fullLocation||'')))continue;
  if(!targetRole(j.name,j.typeOfEmployment?.label)||company.studentOnly&&!isStudent(j.name,j.typeOfEmployment?.label))continue;
  const d=await request(`${root}/${encodeURIComponent(j.id)}`);
  if(d.visibility&&d.visibility!=='PUBLIC'){closed++;continue;}
  if(d.company?.identifier&&d.company.identifier.toLowerCase()!==company.board.toLowerCase())throw new Error('SmartRecruiters employer identity mismatch');
  const location=[d.location?.city,d.location?.region,(d.location?.country||'').toLowerCase()==='ca'?'Canada':d.location?.country].filter(Boolean).join(', ');
  const description=Object.values(d.jobAd?.sections||{}).map(s=>sanitize(String(s?.text||''),{allowedTags:[],allowedAttributes:{}})).join('\n\n');
  const url=`https://jobs.smartrecruiters.com/${company.board}/${j.id}`;
  entries.push({raw:{location,publishedAt:d.releasedDate||j.releasedDate,workplaceType:d.location?.remote?'remote':'unknown'},normalized:{jobId:d.id||j.id,title:d.name||j.name,description,location,employmentType:d.typeOfEmployment?.label||j.typeOfEmployment?.label||'',applyUrl:url,jobUrl:url}});
 }
 return {entries,fetched:list.length,closed};
}
