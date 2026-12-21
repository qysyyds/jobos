import sanitize from 'sanitize-html';
import {stableId} from './pipeline.mjs';
const norm=t=>t.toLowerCase().replace(/[^a-z0-9]/g,'');
export function parseFeed(xml,source,now=Date.now()){
 if(!xml.includes('<rss')||!xml.includes('</rss>'))throw Error('Invalid RSS');
 const host=source==='Indeed'?'ca.indeed.com':'ca.linkedin.com';
 const rows=[];
 for(const item of xml.split('<item>').slice(1)){
  if(!item.includes('<source url="https://'+host+'">'))continue;
  const get=tag=>item.split('<'+tag+'>')[1]?.split('</'+tag+'>')[0]||'';
  const title=sanitize(get('title'),{allowedTags:[]}).replace(/&amp;/g,'&').replace(/ - (LinkedIn|Indeed)$/,'').trim();
  const url=get('link').replaceAll('&amp;','&'),published=Date.parse(get('pubDate'));
  if(!/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]+(?:\?oc=\d+)?$/.test(url)||!Number.isFinite(published)||published>now)continue;
  if(!/\b2027\b/.test(title)||!/\b(intern(ship)?|co[ -]?op|student|stagiaire)\b/i.test(title)||!/\bdata\b|analytics?|business (analyst|intelligence)|reporting analyst|operations analyst|insights|CX operations/i.test(title))continue;
  const term=/winter|january|hiver/i.test(title)?'Winter':/summer|\bmay\b|été/i.test(title)?'Summer':null;
  if(!term||/\b(12|16|24)[ -]months?\b/i.test(title)&&!/(?:\b4|\b8)\b/.test(title))continue;
  const until=Math.min(now+72*3600000,published+21*86400000,Date.parse(term==='Winter'?'2027-02-01':'2027-06-01'));
  if(until<=now)continue;
  rows.push({source,id:stableId(source+norm(title)),title,url,term,until,published});
 }
 return rows;
}
export async function cloudIndex(db){
 const {data:{users},error}=await db.auth.admin.listUsers({perPage:2});
 if(error||users.length!==1)throw Error('Owner not resolved');
 const user_id=users[0].id,name='jobos:data:rss:v1',now=Date.now();
 const table=()=>db.from('saved_searches');
 const read=async()=> (await table().select('filters').eq('user_id',user_id).eq('name',name).maybeSingle().throwOnError()).data?.filters??{};
 const old=await read(),checks={},rows=new Map((old.rows||[]).filter(j=>j.until>now).map(j=>[j.id,j]));
 for(const [source,path] of [['LinkedIn','ca.linkedin.com/jobs/view'],['Indeed','ca.indeed.com/viewjob']]){
  let success=0;
  for(const query of ['"Winter 2027" analyst co-op','"2027" "data analyst" intern','"Summer 2027" analytics intern']){
   try{
    const q='site:'+path+' Canada '+query;
    const response=await fetch('https://news.google.com/rss/search?hl=en-CA&gl=CA&ceid=CA:en&q='+encodeURIComponent(q),{signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const found=parseFeed(await response.text(),source,now);
    for(const j of found)if(!rows.has(j.id)||rows.get(j.id).published<=j.published)rows.set(j.id,j);
    success++;
   }catch(e){console.warn('RSS',source,e.message)}
  }
  checks[source]={time:now,status:success===3?'searched':success?'partial':'blocked'};
  console.log('Job index',source,success+'/3',Array.from(rows.values()).filter(j=>j.source===source).length);
 }
 const filters={checks,rows:[...rows.values()]};
 await table().upsert({user_id,name,filters},{onConflict:'user_id,name'}).throwOnError();
 const result=await read();
 if(result.rows.length!==rows.size||result.rows.some(j=>!rows.has(j.id)))throw Error('Index readback failed');
 console.log('Index verified',rows.size,'unique titles',new Set(result.rows.map(j=>norm(j.title))).size);
}
