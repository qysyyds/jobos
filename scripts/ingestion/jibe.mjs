import {createRequire} from 'node:module';
const sanitize=createRequire(import.meta.url)('sanitize-html');
export async function collectJibePages(fetchPage){
 const jobs=new Map(),pages=new Set();let expected=null,rawCount=0;
 for(let page=1;page<=200;page++){
  const d=await fetchPage(page);
  if(!Array.isArray(d.jobs)||!Number.isFinite(d.totalCount)||d.totalCount<0)throw new Error('Invalid iCIMS/Jibe list response');
  if(page===1)expected=d.totalCount;
  const fingerprint=JSON.stringify(d.jobs.map(j=>[j.data?.req_id,j.data?.language]));
  if(d.jobs.length&&pages.has(fingerprint))throw new Error('iCIMS/Jibe repeated page');
  pages.add(fingerprint);rawCount+=d.jobs.length;
  for(const row of d.jobs){const j=row.data;if(!j?.req_id||!j.title)throw new Error('Missing iCIMS/Jibe posting identity');const id=String(j.req_id);if(!jobs.has(id)||j.language==='en-us')jobs.set(id,j);}
  if(rawCount>=expected)return [...jobs.values()];
  if(!d.jobs.length)throw new Error('iCIMS/Jibe ended before advertised count');
 }
 throw new Error('iCIMS/Jibe pagination safety cap');
}
export function jibeIsPublic(j){return !(j.meta_data?.icims?.jps_is_public===false||j.searchable===false||j.applyable===false||(j.internal===true&&j.meta_data?.icims?.jps_is_public!==true));}
export async function fetchJibe(company){
 if(!/^(?:jobs|careers)\.[a-z0-9.-]+$/.test(company.board))throw new Error('Invalid iCIMS/Jibe board host');
 const root=`https://${company.board}`;
 const list=await collectJibePages(page=>readJibePage(root,page));
 const entries=[];let closed=0;
 for(const j of list){
  if(!jibeIsPublic(j)){closed++;continue;}
  if(!/^[a-zA-Z0-9_-]+$/.test(String(j.slug||j.req_id)))throw new Error('Invalid iCIMS/Jibe job path');
  const location=[j.full_location,j.state,j.country].filter(Boolean).join(' / ');
  const url=`${root}/jobs/${encodeURIComponent(j.slug||j.req_id)}`;
  const description=[...new Set([j.description,j.responsibilities,j.qualifications].filter(x=>typeof x==='string'))].map(s=>sanitize(s.replace(/<\/(p|li|div)>/gi,'$&\n'),{allowedTags:[],allowedAttributes:{}})).join('\n\n');
  entries.push({raw:{location,publishedAt:j.posted_date,workplaceType:j.location_type},normalized:{jobId:String(j.req_id),title:j.title,description,employmentType:j.employment_type||'',location,applyUrl:url,jobUrl:url}});
 }
 return {entries,fetched:list.length,closed};
}

export async function readJibePage(root,page,send=fetch,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const r=await send(root+'/api/jobs?page='+page+'&limit=100&country=Canada',{
    headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});
   if(!r.ok)throw Error('iCIMS/Jibe HTTP '+r.status);
   if(r.redirected&&r.headers.get('content-type')?.includes('text/html')&&
      /^https:\/\/(www\.aon\.com\/en\/about\/careers|ajg\.ssogen\.com\/jobs)\/?(?:[?#]|$)/.test(r.url)){
    throw Error('Jibe redirected to unavailable careers page: '+new URL(r.url).hostname);
   }
   return await r.json();
  }catch(e){
   const code=e.cause?.code||e.name;
   if(!['UND_ERR_CONNECT_TIMEOUT','ETIMEDOUT','ECONNRESET','TimeoutError','EAI_AGAIN','UND_ERR_SOCKET'].includes(code))throw e;
   if(attempt===2)throw Error('Jibe connection unavailable after 3 attempts: '+code);
   await wait(1500*2**attempt);
  }
 }
}
