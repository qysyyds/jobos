import {readFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {parseDocument,DomUtils} from 'htmlparser2';
import sanitize from 'sanitize-html';
import {stableId} from './pipeline.mjs';

export const boards=JSON.parse(readFileSync(new URL('../../src/data/external-job-boards.json',import.meta.url),'utf8'));
export const indexBoards=boards.filter(b=>b.mode==='index');
const WWR='https://weworkremotely.com/remote-jobs.rss';
const QUERIES=[
 '"Winter 2027" (intern OR co-op OR student)',
 '"January 2027" (intern OR co-op OR student)',
 '"Summer 2027" (intern OR co-op OR student)',
 '"May 2027" (intern OR co-op OR student)'
];
const student=/\b(?:intern(?:ship)?|co[ -]?op|student|stagiaire)\b/i;
const notVacancy=/\b(?:talent (?:pool|community)|candidate pool|inventory|expression of interest|ongoing (?:winter|summer|student)|general (?:application|interest))\b/i;
const focus=/\b(?:data|analytics?|analyst|statistics|actuarial|finance|financial|accounting|risk|pension|insurance|business|operations|administrat(?:ion|ive)|research|marketing|pricing|merchandising|product|reporting|quality assurance|customer (?:success|experience)|supply chain|machine learning|AI)\b/i;
const clean=s=>sanitize(s,{allowedTags:[],allowedAttributes:{}}).replace(/\s+/g,' ').trim();
const hostKey=h=>h.toLowerCase().replace(/^www\./,'');
const scoreTerm=s=>{
 if(!/\b2027\b/.test(s))return null;
 const winter=/(?:winter|jan(?:uary)?|hiver)\s*[-, ]*2027\b|\b2027\s*[-, ]*(?:winter|jan(?:uary)?|hiver)/i.test(s);
 const summer=/(?:summer|may|été|spring)\s*[-, ]*2027\b|\b2027\s*[-, ]*(?:summer|may|été|spring)/i.test(s);
 return winter===summer?null:winter?'Winter':'Summer';
};
const untilFor=(term,published,now)=>Math.min(now+72*3600000,published+21*86400000,Date.parse(term==='Winter'?'2027-02-01':'2027-06-01'));
function parseItems(xml){
 if(typeof xml!=='string'||xml.length>8_000_000||!/<rss[\s>]/i.test(xml)||!/<\/rss\s*>/i.test(xml))throw Error('Invalid RSS response');
 const doc=parseDocument(xml,{xmlMode:true,decodeEntities:true});
 if(!DomUtils.findOne(n=>n.name==='channel',doc.children,true))throw Error('Missing RSS channel');
 return DomUtils.findAll(n=>n.name==='item',doc.children);
}
const el=(item,tag)=>item.children.find(n=>n.name===tag);
const field=(item,tag)=>DomUtils.textContent(el(item,tag)||{children:[]}).trim();
function validPublished(date,now){
 const p=Date.parse(date);
 return Number.isFinite(p)&&p<=now&&p>=now-21*86400000?p:null;
}
function safeUrl(raw){
 try{const u=new URL(raw);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port)return u;}catch{}
}
function result({board,title,url,term,published,location,kind,now}){
 const until=untilFor(term,published,now);
 if(until<=now)return null;
 return {source:board.name,sourceId:board.id,id:stableId('external:'+board.id+':'+(kind==='index'?title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,''):url)),title,url,term,published,until,kind,...(location?{location}:{})};
}
export function parseBoardIndex(xml,board,now=Date.now()){
 const rows=[];
 for(const item of parseItems(xml)){
  const source=el(item,'source');
  const sourceUrl=safeUrl(source?.attribs?.url||'');
  if(!sourceUrl||hostKey(sourceUrl.hostname)!==hostKey(board.indexHost))continue;
  const url=safeUrl(field(item,'link'));
  if(!url||!/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]+(?:\?oc=\d+)?$/.test(url.href))continue;
  const rawTitle=clean(field(item,'title')),sourceName=clean(field(item,'source'));
  const title=sourceName&&rawTitle.endsWith(' - '+sourceName)?rawTitle.slice(0,-sourceName.length-3):rawTitle;
  const published=validPublished(field(item,'pubDate'),now),term=scoreTerm(title);
  if(!published||!term||notVacancy.test(title)||!student.test(title)||!focus.test(title)||title.length>260||/\b(?:12|16|24)\s*[- ]months?\b/i.test(title)&&!/\b(?:4|8)\b/.test(title))continue;
  const row=result({board,title,url:url.href,term,published,kind:'index',now});
  if(row)rows.push(row);
 }
 return rows;
}
export function parseWwr(xml,now=Date.now()){
 const board=boards.find(b=>b.id==='wwr'),rows=[];
 for(const item of parseItems(xml)){
  const title=clean(field(item,'title')),description=clean(field(item,'description'));
  const rawRegion=field(item,'region')||field(item,'location');
  const location=clean(rawRegion);
  // Never infer Canada eligibility from a company HQ or an incidental mention.
  if(!/\bCanada\b|\b(?:Anywhere in the World|Worldwide|North America)\b/i.test(location)||/exclud(?:e|es|ing) Canada|not Canada/i.test(location))continue;
  const url=safeUrl(field(item,'link')),published=validPublished(field(item,'pubDate'),now);
  if(!url||hostKey(url.hostname)!=='weworkremotely.com'||!url.pathname.startsWith('/remote-jobs/')||!published||notVacancy.test(title)||!student.test(title)||!focus.test(title)||title.length>260)continue;
  const term=scoreTerm(title)||scoreTerm(description);
  if(!term)continue;
  url.search='';url.hash='';
  const row=result({board,title,url:url.href,term,published,location,kind:'rss',now});
  const expires=Date.parse(field(item,'expires_at'));
  if(row&&(!Number.isFinite(expires)||expires>now)){if(Number.isFinite(expires))row.until=Math.min(row.until,expires);rows.push(row);}
 }
 return rows;
}
export async function collectExternalBoards({fetcher=fetch,now=Date.now(),log=console.log}={}){
 const output={};
 async function read(url){
  const r=await fetcher(url,{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw Error('HTTP '+r.status);
  return r.text();
 }
 // Bounded concurrent network reads; a blocked source does not delete its prior leads.
 async function run(board){
  const rows=new Map();let success=0;
  const urls=board.mode==='rss'?[WWR]:QUERIES.map(q=>'https://news.google.com/rss/search?hl=en-CA&gl=CA&ceid=CA:en&q='+encodeURIComponent('site:'+board.indexHost+board.indexPath+' Canada '+q));
  for(const url of urls)try{
   const xml=await read(url);
   const found=board.mode==='rss'?parseWwr(xml,now):parseBoardIndex(xml,board,now);
   for(const row of found)if(!rows.has(row.id)||rows.get(row.id).published<=row.published)rows.set(row.id,row);
   success++;
  }catch(e){log('External board '+board.id+': '+e.message);}
  output[board.id]={status:success===urls.length?'searched':success?'partial':'blocked',time:now,matches:rows.size,rows:[...rows.values()]};
 }
 const queue=boards.filter(b=>['index','rss'].includes(b.mode));
 for(let i=0;i<queue.length;i+=3)await Promise.all(queue.slice(i,i+3).map(run));
 return output;
}
export function mergeExternal(old,results,now){
 const checks={...old.checks};
 const rows=new Map((old.rows||[]).filter(j=>j.until>now).map(j=>[j.id,j]));
 for(const [id,{rows:found,...check}] of Object.entries(results)){
  checks[id]=check;
  for(const j of found){
   if(j.until<=now)continue;
   if(!rows.has(j.id)||rows.get(j.id).published<=j.published)rows.set(j.id,j);
  }
 }
 return {checks,rows:[...rows.values()]};
}
export async function syncExternalBoards(db,{collect=collectExternalBoards,now=Date.now()}={}){
 const {data:{users},error}=await db.auth.admin.listUsers({perPage:2});
 if(error||users.length!==1)throw Error('Single-owner workspace required');
 const user_id=users[0].id,name='jobos:external:boards:v1';
 const table=()=>db.from('saved_searches');
 const read=async()=> (await table().select('filters').eq('user_id',user_id).eq('name',name).maybeSingle().throwOnError()).data?.filters??{};
 const old=await read(),checks=await collect({now}),filters=mergeExternal(old,checks,now);
 await table().upsert({user_id,name,filters},{onConflict:'user_id,name'}).throwOnError();
 const verified=await read();
 if(!isDeepStrictEqual(verified,filters))throw Error('External source readback failed');
 console.log('External board readback:',filters.rows.length,'leads,',Object.keys(checks).length,'source checks');
 return filters;
}
