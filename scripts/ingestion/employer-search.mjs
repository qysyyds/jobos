export function parseSearch(html){
  const m=html.match(/"totalHits":(\d+),"data":\{"jobs":/);
  if(!m)throw Error('Employer search unavailable');
  const part=html.slice(m.index+m[0].length);
  let depth=0,quoted=false,i=0;
  for(;i<part.length;i++){
   const c=part[i];
   if(quoted&&c==='\\'){i++;continue}
   if(c==='"')quoted=!quoted;
   if(!quoted&&c==='[')depth++;
   if(!quoted&&c===']'&&!--depth)break;
  }
  const jobs=JSON.parse(part.slice(0,i+1));
  if(!Array.isArray(jobs))throw Error('Invalid employer jobs');
  return {jobs,total:Number(m[1])};
}
import {normalizeJob,isStudent} from './pipeline.mjs';
import {workdayBoard} from './workday.mjs';

const portals=new Map([
 ['manulife/wd3/MFCJH_Jobs','https://careers.manulife.com/global/en'],
 ['bmo/wd3/Campus','https://jobs.bmo.com/ca/en'],
 ['rbc/wd3/RBCEARLYTALENT1','https://jobs.rbc.com/ca/en']
]);
async function page(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(16000)});
 if(!r.ok||new URL(r.url).origin!==new URL(url).origin)throw Error('Employer portal HTTP '+r.status);
 return r.text();
}
export async function portalJobs(company,stamp){
 const base=portals.get(company.board);
 if(!base)return [];
 const jobs=new Map();
 const {origin}=workdayBoard(company.board);
 for(const keyword of (company.name==='RBC'?['actuarial']:['intern','co-op','actuarial'])){
  for(let from=0;from<200;){
   const result=parseSearch(await page(base+'/search-results?keywords='+keyword+'&from='+from));
   for(const j of result.jobs){
    if(j.country!=='Canada'||!isStudent(j.title,'')||!/^([A-Z]+-?)?\d{5,}$/.test(j.jobId)||jobs.has(j.jobId)||/202[5689]/.test(j.title))continue;
    const link=new URL(j.applyUrl);
    const site=link.pathname.split('/')[1];
    if(link.origin!==origin||!/^[\w-]+$/.test(site)||/privileged|private/i.test(site)||!link.pathname.includes(j.jobId))continue;
    const normalized=normalizeJob({...company,board:company.board.replace(/[^/]+$/,site)},
     {location:j.location,publishedAt:j.postedDate},{jobId:j.jobId,title:j.title,location:j.location,employmentType:'internship',
     description:j.descriptionTeaser||'',applyUrl:origin+link.pathname.replace(/\/apply$/,'')},stamp);
    if(!normalized)continue;
    const url=base+'/job/'+j.jobId;
    const detail=await page(url);
    if(!detail.includes('"applyUrl"')||!detail.includes('"jobId":"'+j.jobId+'"'))continue;
    const end=detail.match(/"postingEndDate":"(\d{4}-\d\d-\d\d)"/)?.[1];
    if(end&&end<stamp.slice(0,10))continue;
    jobs.set(j.jobId,{...normalized,url,deadline:end?end+'T23:59:59Z':null});
   }
   from+=result.jobs.length;
   if(!result.jobs.length||from>=result.total)break;
  }
 }
 return [...jobs.values()];
}
