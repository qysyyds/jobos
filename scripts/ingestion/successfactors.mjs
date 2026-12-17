import {parseDocument,DomUtils} from 'htmlparser2';
import {targetRole,isStudent} from './pipeline.mjs';
const elements=(doc,predicate)=>DomUtils.findAll(n=>n.type==='tag'&&predicate(n),doc.children);
const text=node=>DomUtils.textContent(node).replace(/\s+/g,' ').trim();
export function parseSuccessFactorsList(html,url){
 const doc=parseDocument(html),base=new URL(url);
 const table=elements(doc,n=>n.name==='table'&&n.attribs.id==='searchresults')[0];
 if(!table)throw new Error('SuccessFactors search table not found');
 const match=/Results\s+[\d,]+\s+to\s+[\d,]+\s+of\s+([\d,]+)/i.exec(table.attribs['aria-label']||'');
 if(!match)throw new Error('SuccessFactors result count missing');
 const total=Number(match[1].replaceAll(',','')),jobs=new Map();
 for(const a of elements(table,n=>n.name==='a'&&(n.attribs.class||'').split(/\s+/).includes('jobTitle-link'))){
  const u=new URL(a.attribs.href,base);const id=/\/(\d+)\/?$/.exec(u.pathname)?.[1];
  if(u.protocol!=='https:'||u.origin!==base.origin||!/^\/(?:[a-zA-Z0-9_-]+\/)?job\//.test(u.pathname)||!id)throw new Error('Untrusted SuccessFactors job link');
  jobs.set(id,{id,title:text(a),url:u.href});
 }
 const offset=Number(base.searchParams.get('startrow')||0);
 const next=elements(doc,n=>n.name==='a'&&!!n.attribs.href).map(a=>{try{return new URL(a.attribs.href,base);}catch{return null;}}).filter(u=>u&&u.origin===base.origin&&u.pathname===base.pathname&&u.searchParams.has('startrow')&&Number(u.searchParams.get('startrow'))>offset).sort((a,b)=>Number(a.searchParams.get('startrow'))-Number(b.searchParams.get('startrow')))[0];
 return {jobs:[...jobs.values()],total,next:next?.href||null};
}
export function parseSuccessFactorsDetail(html,list){
 const doc=parseDocument(html);
 if(!elements(doc,n=>(n.attribs.itemtype||'').includes('schema.org/JobPosting')).length)throw new Error('SuccessFactors posting microdata missing');
 const title=elements(doc,n=>n.attribs.itemprop==='title')[0];
 const description=elements(doc,n=>n.attribs.itemprop==='description')[0];
 if(!title||!description)throw new Error('SuccessFactors posting content missing');
 const meta=elements(doc,n=>n.name==='meta'&&!!n.attribs.itemprop);
 const values=key=>meta.filter(n=>n.attribs.itemprop===key).map(n=>n.attribs.content||'');
 const countries=values('addressCountry').map(c=>c.toUpperCase()==='CA'?'Canada':c.toUpperCase()==='US'?'United States':c);
 const location=[...new Set([...values('addressLocality'),...values('addressRegion'),...countries])].join(' / ');
 const posted=values('datePosted')[0]||null;
 return {raw:{location,publishedAt:posted},normalized:{jobId:list.id,title:text(title),description:DomUtils.textContent(description).trim(),employmentType:'',location,applyUrl:list.url,jobUrl:list.url}};
}
async function get(url){
 for(let attempt=0;attempt<3;attempt++){
  let r;
  try{r=await fetch(url,{signal:AbortSignal.timeout(20000)});}
  catch(e){if(attempt===2)throw Error('SuccessFactors network '+(e.cause?.code||e.message));}
  if(r?.ok)return r.text();
  if(r&&(r.status<500||attempt===2))throw Error('SuccessFactors HTTP '+r.status);
  await new Promise(resolve=>setTimeout(resolve,1500*2**attempt));
 }
}
export async function fetchSuccessFactors(company){
 if(!/^[a-z0-9.-]+$/.test(company.board))throw new Error('Invalid SuccessFactors host');
 const origin=`https://${company.board}`;const search=new URL(company.searchPath||'/search/?q=&startrow=0',origin);if(search.origin!==origin||!/^\/(?:[a-zA-Z0-9_-]+\/)?search\/$/.test(search.pathname))throw new Error('Untrusted SuccessFactors search path');let url=search.href,expected=null;const seenPages=new Set(),jobs=new Map();
 for(let page=0;url;page++){
  if(page>=100||seenPages.has(url))throw new Error('SuccessFactors repeated page or pagination cap');seenPages.add(url);
  const d=parseSuccessFactorsList(await get(url),url);if(expected===null)expected=d.total;
  for(const j of d.jobs)jobs.set(j.id,j);
  if(d.next&&company.board==='jobs.scotiabank.com'){
   const next=new URL(d.next),offset=Number(new URL(url).searchParams.get('startrow'));
   next.searchParams.set('startrow',String(offset+18));
   url=offset+d.jobs.length>=d.total?null:next.href;
  }else url=d.next;
 }
 if(jobs.size<expected&&company.board==='jobs.scotiabank.com'){
  // Reconcile boundary moves in a live board using the reverse ordering.
  const reverse=new URL(search);
  reverse.searchParams.set('sortColumn','referencedate');
  reverse.searchParams.set('sortDirection','asc');
  for(let offset=0;offset<expected&&offset<2000;offset+=22){
   reverse.searchParams.set('startrow',String(offset));
   const d=parseSuccessFactorsList(await get(reverse.href),reverse.href);
   for(const j of d.jobs)jobs.set(j.id,j);
   if(!d.next||jobs.size>=expected)break;
  }
 }
 if(jobs.size<expected)throw new Error('SuccessFactors incomplete listing');
 const entries=[];
 for(const j of jobs.values())if(targetRole(j.title,'')&&(!company.studentOnly||isStudent(j.title,'')))entries.push(parseSuccessFactorsDetail(await get(j.url),j));
 return {entries,fetched:jobs.size,closed:0};
}
