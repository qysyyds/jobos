import {parseSearch} from './employer-search.mjs';
import {createClient} from '@supabase/supabase-js';
import {stableId} from './pipeline.mjs';
import {parseSuccessFactorsDetail} from './successfactors.mjs';
import sanitize from 'sanitize-html';
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY);
const now=new Date(), stamp=now.toISOString();
const dry=process.argv.includes('--dry');
const clean=s=>sanitize(s,{allowedTags:[],allowedAttributes:{}}).replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
async function read(url){
 const r=await fetch(url,{signal:AbortSignal.timeout(16000)});
 if(!r.ok)throw Error(String(r.status)+' '+new URL(url).hostname);
 return r.text();
}
const companies=(await db.from('companies').select('id,name').throwOnError()).data;
const companiesByName=new Map(companies.map(c=>[c.name,c.id]));
const focus=/data (analy|science|scientist|intern|management|reporting|quality)|analytics|business intelligence|business analyst|reporting analyst|insights|CX operations|customer experience analyst|operations analyst/i;
async function save(name,key,title,location,apply_url,description,end,also=''){
 if(!/2027/.test(title)||!/(winter|summer|january)/i.test(title))return;
 const deadline_at=end?end+'T23:59:59Z':null;
 if(deadline_at&&Date.parse(deadline_at)<now)return;
 const sunset=/winter|january/i.test(title)?'2027-01-11':'2027-05-15';
 const expires_at=new Date(Math.min(Date.parse(deadline_at||sunset),+now+72*3600000)).toISOString();
 if(expires_at<=stamp)return;
 const fingerprint='data-feed:'+key;
 let query=db.from('jobs').select('id,fingerprint,apply_url').eq('is_active',true);
 query=also?query.or('apply_url.ilike.*'+also+'*,fingerprint.eq.'+fingerprint):query.eq('apply_url',apply_url);
 const old=(await query.throwOnError()).data;
 const own=old.find(j=>j.fingerprint===fingerprint||j.fingerprint==='curated:'+j.apply_url);
 if(old.length&&!own)return;
 console.log(name,key,title,end||'');
 if(dry)return;
 let company_id=companiesByName.get(name);
 if(!company_id){
  company_id=stableId('data-employer:'+name);
  await db.from('companies').upsert({id:company_id,name},{onConflict:'id',ignoreDuplicates:true}).throwOnError();
  companiesByName.set(name,company_id);
 }
 const row={company_id,title,location,apply_url,description:description.slice(0,10000),deadline_at,expires_at,last_seen_at:stamp,category:'Data & Analytics',employment_type:/co-op/i.test(title)?'co-op':'internship'};
 if(own)await db.from('jobs').update(row).eq('id',own.id).throwOnError();
 else await db.from('jobs').upsert({...row,id:stableId(fingerprint),fingerprint},{onConflict:'id'}).throwOnError();
}
async function rbc(){
 const seen=new Set();
 for(let from=0;from<600;){
  const html=await read('https://jobs.rbc.com/ca/en/featuredopportunities/student-early-talent-jobs?from='+from+'&rk=l-student-early-talent&s=1');
  const {jobs,total}=parseSearch(html);
  if(!jobs.length)throw Error('RBC pagination stopped');

  for(const j of jobs){
   if(seen.has(j.jobId))continue;
   seen.add(j.jobId);
   if(j.country!=='Canada'||!focus.test(j.title)||!/^R-\d+$/.test(j.jobId)||!/2027/.test(j.title))continue;
   const url='https://jobs.rbc.com/ca/en/job/'+j.jobId;
   const detail=await read(url);
   const end=detail.match(/"postingEndDate":"(\d{4}-\d\d-\d\d)"/)?.[1];
   if(end&&detail.includes('"applyUrl"'))await save('RBC',j.jobId,j.title,j.cityState,url,j.descriptionTeaser||'See RBC for requirements.',end,j.jobId.slice(2));
  }
  from+=jobs.length;
  if(from>=total){if(seen.size<total*0.8)throw Error('RBC results incomplete');break;}
 }
 console.log('RBC unique listings',seen.size);
}
async function fan(){
 const {jobs}=JSON.parse(await read('https://boards-api.greenhouse.io/v1/boards/fanduel/jobs?content=true'));
 for(const j of jobs){
  if(!/Toronto|Canada/.test(j.location.name)||!/co-op|intern\b/i.test(j.title)||!Number.isInteger(j.id))continue;
  const description=clean(clean(j.content).replace(/&lt;/g,'<').replace(/&gt;/g,'>'));
  if(!focus.test(j.title)&&!(/Commercial/i.test(j.title)&&/analy|reporting/i.test(description)))continue;
  await save('FanDuel','fd'+j.id,j.title,j.location.name,'https://boards.greenhouse.io/embed/job_app?token='+j.id,description,null,String(j.id));
 }
}
async function teck(){
 const url='https://jobs.teck.com/job/Business-Insights-Co-op/54584-en_US',s=await read(url);
 if(/Apply now/i.test(s)&&/January 4, 2027/.test(s)&&/Business Insights Co-op/.test(s))await save('Teck','teck54584','Business Insights Co-op · Winter 2027 · 8 months','Vancouver, BC',url,'January 4 start. Confirm remaining availability on Teck.');
}
async function celestica(){
 const s=await read('https://careers.celestica.com/search/?q=analytics&locationsearch=Toronto');
 const links=new Set([...s.matchAll(/href="(\/job\/Toronto-[^"]*Intern[^"]*\/(\d+)\/)" /gi)].map(m=>m[1]));
 console.log('Celestica candidates',links.size);
 for(const path of links){
  const url='https://careers.celestica.com'+path,id=path.split('/').at(-2);
  const {normalized:j}=parseSuccessFactorsDetail(await read(url),{id,url});
  if(!focus.test(j.title))continue;
  const start=j.description.match(/(January|May|Summer|Winter)\s*,?\s*2027/i)?.[1];
  if(start)await save('Celestica','cel'+id,j.title+' · '+(/jan|winter/i.test(start)?'Winter':'Summer')+' 2027','Toronto, ON',url,j.description,null,id);
 }
}
import {discovery} from './data-discovery.mjs';
async function techInsights(){
 const base='https://techinsights.applytojob.com/apply';
 const board=await read(base);
 const links=new Set([...board.matchAll(/href="(https:\/\/techinsights\.applytojob\.com\/apply\/[a-z0-9]+\/[^"]+)"/gi)].map(m=>m[1]));
 if(!links.size)throw Error('Missing job links');
 for(const url of links){
  if(!/data|analytics|business-analy|insights-/i.test(url.split('/').at(-1))||!/intern|co-?op/i.test(url))continue;
  const page=await read(url);
  for(const m of page.matchAll(/type="application\/ld\+json">([\s\S]*?)<\/script>/g)){
   const j=JSON.parse(m[1]),a=j.jobLocation?.address;
   if(j['@type']!=='JobPosting'||!focus.test(j.title)||!page.includes('form_submit_new_resume')||! /^(ON|QC|BC|AB|NS|MB|SK|NB|NL|PE)$/.test(a?.addressRegion))continue;
   await save('TechInsights','tech-'+url.split('/').at(-2),j.title,a.addressLocality+', '+a.addressRegion,url,clean(j.description));
  }
 }
}
async function validus(){
 const j=JSON.parse(await read('https://apply.workable.com/api/v2/accounts/validus-risk-management/jobs/61D0F5E0CF'));
 if(j.state==='published')await save('Validus','validus61',j.title,j.location.city+', ON','https://apply.workable.com/validus-risk-management/j/61D0F5E0CF/',clean(j.description),null,'61D0F5E0CF');
}
let coveoConfirmed=false;
async function coveo(){
 const url='https://www.coveo.com/en/company/careers/open-positions/8827727002?gh_jid=8827727002';
 const html=await read(url);
 if(/Business Analysis Intern, Winter 2027/i.test(html)){
  await save('Coveo','cov8827727002','Business Analysis Intern, Winter 2027','Montreal, QC',url,'Check language requirements and availability on Coveo.');
  coveoConfirmed=true;
 }
}
async function kawartha(){
 const root='https://kawartha.bamboohr.com/careers/';
 for(const j of JSON.parse(await read(root+'list')).result){
  if(['683','687','694'].includes(j.id)&&/Summer Student/i.test(j.jobOpeningName))await save('Kawartha Dairy','kw'+j.id,j.jobOpeningName+' · Summer 2027',j.location.city+', '+j.location.state,root+j.id,'Confirm dates on employer site.');
 }
}
async function indexes(){await discovery(read,save,coveoConfirmed)}
for(const run of [techInsights,validus,coveo,kawartha,indexes,fan,teck,celestica,rbc]){
 try{await run()}catch(e){console.error(run.name,e.message);process.exitCode=1}
}
