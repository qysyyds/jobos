// Real database acceptance: fetch+sync, replay identical payload, then compare.
import {resolve} from 'node:path';
import {stableId} from './pipeline.mjs';
import {sourceCheckpointsMatch,selectedReplayStable} from './validation.mjs';
import {ingestionDir} from './selection.mjs';
import {createClient} from '@supabase/supabase-js';
import {spawn} from 'node:child_process';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const key=process.env.SUPABASE_SECRET_KEY;
if(!key||key.startsWith('sb_publishable_')){console.error('Configure the server-only SUPABASE_SECRET_KEY locally first. No writes performed.');process.exit(1);}
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,key,{auth:{persistSession:false,autoRefreshToken:false}});
function checked(r){if(r.error)throw new Error(r.error.message);return r.data;}
async function snapshot(){
 const jobs=[];for(let offset=0;;offset+=500){const page=checked(await db.from('jobs').select('id,fingerprint,ingested_at').order('id').range(offset,offset+499));jobs.push(...page);if(page.length<500)break;}
 const sources=checked(await db.from('job_sources').select('id,last_success_at,last_error').order('id'));
 const personal={};
 for(const table of ['saved_jobs','applications','application_events']){const r=await db.from(table).select('*',{count:'exact',head:true});checked(r);personal[table]=r.count;}
 return {jobs,sources,personal};
}
async function run(args){await new Promise((resolve,reject)=>{const child=spawn(process.execPath,['--env-file=.env.local','scripts/ingestion/sync.mjs',...args],{stdio:'inherit'});child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(new Error(`Sync exited ${code}`)));});}
try{
 const before=await snapshot();
 const initialArgs=process.argv.slice(2);await run(initialArgs.includes('--reuse-first')?['--reuse',...initialArgs]:initialArgs);
 const first=await snapshot();
 const args=process.argv.slice(2);await run(['--reuse',...args]);
 const second=await snapshot();
 const previous=new Map(before.jobs.map(j=>[j.id,j]));
 const preserved=before.jobs.every(old=>second.jobs.some(j=>j.id===old.id&&j.ingested_at===old.ingested_at));
 const payload=JSON.parse(await readFile(resolve(ingestionDir(process.argv.slice(2)),'latest-batches.json'),'utf8'));
 const replayStable=selectedReplayStable(first,second,payload.batches);
 const personalUnchanged=JSON.stringify(before.personal)===JSON.stringify(second.personal);
 const unique=second.jobs.filter(j=>j.fingerprint!==null).length===new Set(second.jobs.filter(j=>j.fingerprint!==null).map(j=>j.fingerprint)).size;
 const sourceIds=new Set(payload.batches.map(b=>stableId(`source:${b.company.provider}:${b.company.board}`)));
 const sourceCheckpointsVerified=sourceCheckpointsMatch(second.sources,payload.batches,payload.fetchedAt);
 const report={replayComparisonScope:'selected payload jobs and sources; global identity and personal-record safeguards retained',verifiedSourceCount:sourceIds.size,sourceCheckpointsVerified,beforeSources:before.sources.length,afterSources:second.sources.length,reusedFirstPayload:process.argv.includes('--reuse-first'),verifiedAt:new Date().toISOString(),beforeJobs:before.jobs.length,afterJobs:second.jobs.length,newJobs:second.jobs.filter(j=>payload.batches.some(b=>b.jobs.some(x=>x.id===j.id))&&!previous.has(j.id)).length,existingIdsAndFirstIngestedPreserved:preserved,identicalReplayStable:replayStable,personalRecordCountsUnchanged:personalUnchanged,uniqueFingerprints:unique};
 const dir=ingestionDir(process.argv.slice(2));await mkdir(dir,{recursive:true});await writeFile(resolve(dir,'sync-verification.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 if(!sourceCheckpointsVerified||!preserved||!replayStable||!personalUnchanged||!unique)process.exitCode=1;
}catch(e){console.error(`Verification stopped: ${e.message}`);process.exitCode=1;}
