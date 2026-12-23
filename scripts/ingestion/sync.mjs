// Trusted local/backend command only. Never import this module into the Next.js client.
import {createClient} from '@supabase/supabase-js';
import {portalJobs} from './employer-search.mjs';
import {saveLeads,accessIssue} from './public-index.mjs';
import {readFile,appendFile} from 'node:fs/promises';
import {ingestionDir,parseShard} from './selection.mjs';
import {resolve} from 'node:path';
import {stableId} from './pipeline.mjs';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SECRET_KEY;
if(!url||!key||key.startsWith('sb_publishable_')||key===process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY){
 console.error('Direct sync needs SUPABASE_SECRET_KEY in the server environment (local .env.local or Actions secret). Keep it server-only; never paste it into chat. No fetch or writes performed.');process.exit(1);
}
if(!key.startsWith('sb_secret_')){
 try{if(JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role!=='service_role')throw new Error();}
 catch{console.error('The sync key must be a Supabase server secret or service-role key. No writes performed.');process.exit(1);}
}
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
// Verify catalog write credential access before making public-board requests.
const check=await db.from('job_sources').select('id').limit(1);
if(check.error){console.error(`Database connection failed: ${check.error.code}`);process.exit(1);}
const reuse=process.argv.includes('--reuse');
// Run once per scheduled catalog refresh, independent of Workday availability.
const args=process.argv.slice(2);
if(!reuse&&!args.includes('--scope')&&!args.includes('--provider')&&(parseShard(args)?.index??0)===0){
 try{await (await import("./cloud-index.mjs")).cloudIndex(db)}catch(e){console.error("Cloud index failed",e.message);process.exitCode=1}
 try{await (await import('./external-board-sync.mjs')).syncExternalBoards(db);}
 catch(e){console.error('External board sync failed:',e.message);process.exitCode=1;}
 try{await import('./data-sync.mjs');console.log('Data internship refresh finished');}
 catch(e){console.error('Data internship refresh failed:',e.message);process.exitCode=1;}
}
if(!reuse){process.env.JOBOS_SYNC_DRIVER='1';await import('./fetch.mjs');}
const {fetchedAt,batches}=JSON.parse(await readFile(resolve(ingestionDir(process.argv.slice(2)),'latest-batches.json'),'utf8'));
if(reuse&&(!Number.isFinite(Date.parse(fetchedAt))||Date.now()-Date.parse(fetchedAt)>3600000)){console.error('Replay payload is older than one hour. Fetch again before syncing.');process.exit(1);}
function checked(result){if(result.error)throw new Error(result.error.message);return result.data;}
let supplemental=0,complete=0,blocked=0,failures=0,leads=0;
const warnings=[];
for(const batch of batches){const {company,jobs,error}=batch;let sourceId;
 try{
  const companyId=stableId(`company:${company.website}`);
  checked(await db.from('companies').upsert({id:companyId,name:company.name,website:company.website,career_url:company.careerUrl,...(company.industry?{industry:company.industry}:{})},{onConflict:'id'}));
  const source=checked(await db.from('job_sources').upsert({id:stableId(`source:${company.provider}:${company.board}`),company_id:companyId,provider:company.provider,board_key:company.board,career_url:company.careerUrl,last_checked_at:fetchedAt},{onConflict:'provider,board_key'}).select('id').single());
  sourceId=source.id;
  if(error&&accessIssue(company,error)){
   let official=[];
   try{official=await portalJobs(company,fetchedAt)}
   catch(e){console.warn('::warning::'+company.name+' alternate portal unavailable: '+e.message)}
   for(const j of official){
    const expiry=new Date(Date.parse(fetchedAt)+72*3600000).toISOString();
    const row={company_id:companyId,title:j.title,location:j.location,category:j.category,
     employment_type:j.employmentType,description:j.description,apply_url:j.url,posted_at:j.postedAt,
     last_seen_at:fetchedAt,deadline_at:j.deadline,expires_at:j.deadline&&j.deadline<expiry?j.deadline:expiry,is_active:true};
    const old=checked(await db.from('jobs').select('id,ingested_at,deadline_at').eq('id',j.id).maybeSingle());
    if(old?.deadline_at&&!j.deadline){
     if(Date.parse(old.deadline_at)<Date.parse(fetchedAt))continue;
     row.deadline_at=old.deadline_at;
     if(Date.parse(old.deadline_at)<Date.parse(expiry))row.expires_at=old.deadline_at;
    }
    checked(await db.from('jobs').upsert({...row,id:j.id,ingested_at:old?.ingested_at||fetchedAt,fingerprint:j.fingerprint},{onConflict:'id'}));
    supplemental++;
   }
   const n=await saveLeads(db,company,companyId,fetchedAt);
   const warning=error+(official.length?' | '+official.length+' official portal matches':'')+(n?' | '+n+' unverified index leads':'');
   checked(await db.from('job_sources').update({last_error:warning}).eq('id',sourceId));
   blocked++;leads+=n;
   warnings.push(company.name+' · '+warning);
   console.warn('::warning::'+company.name+' · '+warning);
   continue;
  }
  if(error)throw new Error(error);
  for(let offset=0;offset<jobs.length;offset+=100){
   const chunk=jobs.slice(offset,offset+100);
   const previous=checked(await db.from('jobs').select('id,ingested_at').in('id',chunk.map(j=>j.id)));
   const ingested=new Map(previous.map(j=>[j.id,j.ingested_at]));
   checked(await db.from('jobs').upsert(chunk.map(j=>({id:j.id,company_id:companyId,title:j.title,location:j.location,country_code:'CA',category:j.category,workplace:j.workplace,employment_type:j.employmentType,description:j.description,apply_url:j.url,fingerprint:j.fingerprint,posted_at:j.postedAt,ingested_at:ingested.get(j.id)||fetchedAt,last_seen_at:fetchedAt,deadline_at:j.deadlineAt||null,expires_at:j.deadlineAt||null,is_active:true})),{onConflict:'id'}));
   checked(await db.from('job_source_records').upsert(chunk.map(j=>({source_id:sourceId,external_id:j.externalId,job_id:j.id,source_url:j.url,last_seen_at:fetchedAt})),{onConflict:'source_id,external_id'}));
  }
  checked(await db.from('job_sources').update({last_success_at:fetchedAt,last_error:null}).eq('id',sourceId));
  complete++;
  if(company.provider==='ashby'&&company.board==='cribl'){
   checked(await db.from('job_sources').update({enabled:false}).eq('provider','greenhouse').eq('board_key','cribl'));
  }
  console.log(`${company.name}: synced ${jobs.length} jobs`);
 }catch(e){failures++;if(sourceId)await db.from('job_sources').update({last_error:String(e.message).slice(0,1000)}).eq('id',sourceId);console.error(`${company.name}: sync failed; last successful checkpoint retained · ${String(e.message).slice(0,150)}`);process.exitCode=1;}
}

const summary=`Direct success ${complete}/${batches.length} · Access unavailable ${blocked} · Other failures ${failures} · Official portal jobs ${supplemental} · Unverified leads ${leads}`;
console.log(summary);
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,
 '### '+summary+'\n\n'+warnings.map(x=>'- '+x).join('\n')+'\n');
if(!complete||failures)process.exitCode=1;
