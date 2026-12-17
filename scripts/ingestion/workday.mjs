import {setTimeout as pause} from 'node:timers/promises';
import ats from 'ats-jobs';
import {createRequire} from 'node:module';
import {targetRole,isStudent} from './pipeline.mjs';
const require=createRequire(import.meta.url);
const sanitize=require('sanitize-html');
export function workdayBoard(board){
 const [tenant,pod,site,...extra]=board.split('/');
 if(extra.length||!/^[-a-z0-9]+$/.test(tenant??'')||!/^wd\d+$/.test(pod??'')||!/^[-a-zA-Z0-9_]+$/.test(site??''))throw new Error('Invalid Workday board');
 const origin=`https://${tenant}.${pod}.myworkdayjobs.com`;
 return {tenant,pod,site,origin,root:`${origin}/wday/cxs/${tenant}/${site}`,career:`${origin}/${site}`};
}
export async function request(url,body,send=fetch){

 for(let attempt=0;attempt<2;attempt++){
  let r;
  try{r=await send(url,{method:body?'POST':'GET',headers:{Accept:'application/json',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});}catch(e){if(attempt===1)throw e;await pause(1000);continue;}
  if(r.status===429&&r.headers.get('content-type')?.includes('text/html')){
   const page=await r.text();
   if(/Security Check|Enable JavaScript and cookies|_cf_chl_opt/i.test(page))throw new Error('Workday HTTP 429: browser verification required');
  }
  if((r.status===429||r.status>=500)&&attempt===0){const header=r.headers.get('retry-after')||'3';const delay=/^\d+$/.test(header)?Number(header):Math.ceil((Date.parse(header)-Date.now())/1000);if(!Number.isFinite(delay))throw new Error('Workday HTTP '+r.status);if(delay>30)throw new Error(`Workday HTTP ${r.status}; retry after ${delay}s`);await pause(Math.max(1000,delay*1000));continue;}
  if(!r.ok)throw new Error(`Workday HTTP ${r.status}`);
  return r.json();
 }
 throw new Error('Workday request failed');
}
export function canadaFacet(facets){
 for(const f of facets??[]){const value=f.values?.find(v=>v.descriptor==='Canada');if(value&&f.facetParameter)return {[f.facetParameter]:[value.id]};const nested=canadaFacet(f.values);if(Object.keys(nested).length)return nested;}
 return {};
}
export function detailRecord(company,list,info,now){
 if(info.canApply===false||info.posted===false)return null;
 if(info.endDate&&/^\d{4}-\d{2}-\d{2}$/.test(info.endDate)&&info.endDate<now.slice(0,10))return null;
 const b=workdayBoard(company.board);
 const loc=[info.location,...(info.additionalLocations??[]).map(x=>typeof x==='string'?x:x.descriptor),info.country?.descriptor].filter(Boolean).join(' / ');
 const raw={...list,location:loc,publishedAt:info.startDate,workplaceType:info.remoteType?.descriptor||info.remoteType||list.remoteType||'',_boardUrl:b.career};
 const normalized=ats.normalize('workday',[raw],company.name)[0];
 if(!normalized)return null;
 normalized.jobId=info.jobReqId||info.id;
 if(!normalized.jobId)throw new Error('Missing Workday requisition identity');
 normalized.title=info.title||list.title;
 normalized.location=loc;
 normalized.employmentType=info.timeType||'';
 normalized.description=sanitize(String(info.jobDescription||'').replace(/<\/(p|li|div|h[1-6])>/gi,'$&\n'),{allowedTags:[],allowedAttributes:{}});
 const trusted=`${b.career}${list.externalPath}`;
 normalized.applyUrl=trusted;normalized.jobUrl=trusted;
 return {raw,normalized,endDate:info.endDate||null};
}
export async function collectWorkdayPages(fetchPage){
 const list=[],seen=new Set();let firstTotal=null;
 for(let page=0;page<100;page++){
  const d=await fetchPage(page*20);
  if(!Array.isArray(d.jobPostings))throw new Error('Invalid Workday page response');
  if(page===0&&d.total>0)firstTotal=d.total;
  const before=list.length;
  for(const j of d.jobPostings){if(seen.has(j.externalPath))continue;seen.add(j.externalPath);list.push(j);}
  // Workday total may reflect only the current stateless page; do not use it.
  if(d.jobPostings.length<20||(firstTotal!==null&&list.length>=firstTotal))return list;
  if(list.length===before)throw new Error('Workday repeated a page; completeness unknown');
  if(page===99)throw new Error('Workday pagination cap reached; source not imported');
 }
 return list;
}
export async function fetchWorkday(company,now,fetchData=request){
 const b=workdayBoard(company.board);
 const selected=new Map();
 for(const searchText of company.searchTerms||['']){
  const first=await fetchData(`${b.root}/jobs`,{appliedFacets:{},limit:20,offset:0,searchText});
  if(!Array.isArray(first.jobPostings))throw new Error('Invalid Workday list response');
  const facets=canadaFacet(first.facets);
  const list=await collectWorkdayPages(offset=>offset===0&&!Object.keys(facets).length?Promise.resolve(first):fetchData(`${b.root}/jobs`,{appliedFacets:facets,limit:20,offset,searchText}));
  for(const j of list)selected.set(j.externalPath,j);
 }
 const unique=[...selected.values()];
 const entries=[];let closed=0;
 for(const j of unique.filter(j=>targetRole(j.title,'')&&(!company.studentOnly||isStudent(j.title,'')))){
  if(!j.externalPath?.startsWith('/job/')||j.externalPath.includes('..'))throw new Error('Invalid Workday detail path');
  const d=await fetchData(`${b.root}${j.externalPath}`);
  if(!d.jobPostingInfo)throw new Error('Workday detail unavailable; source not imported');
  const result=detailRecord(company,j,d.jobPostingInfo,now);
  if(result)entries.push(result);else closed++;
 }
 return {entries,fetched:unique.length,closed};
}
