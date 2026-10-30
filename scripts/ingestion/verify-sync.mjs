// Real database acceptance: fetch+sync, replay identical payload, then compare.
import {createClient} from '@supabase/supabase-js';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
const key=process.env.SUPABASE_SECRET_KEY;
if(!key||key.startsWith('sb_publishable_')){console.error('Configure the server-only SUPABASE_SECRET_KEY locally first. No writes performed.');process.exit(1);}
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
function checked(r){if(r.error)throw new Error(r.error.message);return r.data;}
async function snapshot(){
 const jobs=checked(await db.from('jobs').select('id,fingerprint,ingested_at').order('id'));
 const sources=checked(await db.from('job_sources').select('id,last_success_at,last_error').order('id'));
 const personal={};
 for(const table of ['saved_jobs','applications','application_events']){const r=await db.from(table).select('*',{count:'exact',head:true});checked(r);personal[table]=r.count;}
 return {jobs,sources,personal};
}
async function run(args){await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['--env-file=.env.local','scripts/ingestion/sync.mjs',...args],{stdio:'inherit'});child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error(`Sync exited ${code}`)));});}
try{
 const before=await snapshot();
 await run(process.argv.slice(2));
 const first=await snapshot();
 await run(['--reuse']);
 const second=await snapshot();
 const previous=new Map(before.jobs.map(j=>[j.id,j]));
 const preserved=before.jobs.every(old=>second.jobs.some(j=>j.id===old.id&&j.ingested_at===old.ingested_at));
 const replayStable=JSON.stringify(first.jobs)===JSON.stringify(second.jobs)&&JSON.stringify(first.sources)===JSON.stringify(second.sources);
 const personalUnchanged=JSON.stringify(before.personal)===JSON.stringify(second.personal);
 const unique=second.jobs.filter(j=>j.fingerprint!==null).length===new Set(second.jobs.filter(j=>j.fingerprint!==null).map(j=>j.fingerprint)).size;
 const report={verifiedAt:new Date().toISOString(),beforeJobs:before.jobs.length,afterJobs:second.jobs.length,newJobs:second.jobs.filter(j=>!previous.has(j.id)).length,existingIdsAndFirstIngestedPreserved:preserved,identicalReplayStable:replayStable,personalRecordCountsUnchanged:personalUnchanged,uniqueFingerprints:unique};
 await mkdir('work/ingestion',{recursive:true});await writeFile('work/ingestion/sync-verification.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(!preserved||!replayStable||!personalUnchanged||!unique)process.exitCode=1;
}catch(e){console.error(`Verification stopped: ${e.message}`);process.exitCode=1;}
