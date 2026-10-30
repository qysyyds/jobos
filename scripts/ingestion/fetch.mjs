import ats from 'ats-jobs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {normalizeJob,sourceSQL} from './pipeline.mjs';
const companies=JSON.parse(await readFile(new URL('./companies.json',import.meta.url),'utf8'));
const now=new Date().toISOString(),statements=[],report=[];
for(const company of companies){
 try{
  // Preserve original locations and dates: upstream normalization drops secondary
  // locations and substitutes today's date when publication time is missing.
  const {jobs:raw}=await ats.fetchBoard(company.provider,company.board,{timeoutMs:15000,maxRetries:2});
  const jobs=new Map();
  for(const r of raw){const normalized=ats.normalize(company.provider,[r],company.name)[0];if(!normalized)continue;const j=normalizeJob(company,r,normalized,now);if(j)jobs.set(j.externalId,j);}
  statements.push(sourceSQL(company,[...jobs.values()],now));
  report.push({company:company.name,provider:company.provider,fetched:raw.length,accepted:jobs.size,checkedAt:now,error:null});
 }catch(e){const error=String(e.message).slice(0,1000);statements.push(sourceSQL(company,[],now,error));report.push({company:company.name,checkedAt:now,error});}
}
const dir=resolve('work/ingestion');await mkdir(dir,{recursive:true});
await writeFile(resolve(dir,'latest.sql'),`-- Public ATS catalog fetched ${now}. Apply with trusted SQL Editor.\n-- No private user data or secrets. Source-ID dedupe; missing jobs are not auto-expired.\nbegin;\nset local standard_conforming_strings = on;\n${statements.join('\n')}\ncommit;\n`);
await writeFile(resolve(dir,'latest-report.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({report,sqlFile:'work/ingestion/latest.sql'},null,2));
if(report.some(r=>r.error))process.exitCode=1;
