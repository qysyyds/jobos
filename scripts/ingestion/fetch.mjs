import ats from 'ats-jobs';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {selectSources,ingestionDir} from './selection.mjs';
import {fetchAdp} from './adp.mjs';
import {fetchHtmlAts} from './html-ats.mjs';
import {fetchSapUnify} from './sap-unify.mjs';
import {fetchUkg} from './ukg.mjs';
import {fetchOracle} from './oracle.mjs';
import {fetchWorkday} from './workday.mjs';
import {fetchSuccessFactors} from './successfactors.mjs';
import {fetchJibe} from './jibe.mjs';
import {fetchSmartRecruiters} from './smartrecruiters.mjs';
import {normalizeJob,sourceSQL,greenhouseLink} from './pipeline.mjs';
const registry=JSON.parse(await readFile(new URL('./companies.json',import.meta.url),'utf8'));
const companies=selectSources(registry,process.argv.slice(2));
if(!companies.length)throw new Error('No company sources selected');
const now=new Date().toISOString(),results=[];
async function collect(company){
 try{
  let entries,fetched,closed=0;
  if(company.provider==='adp'){
   const result=await fetchAdp(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='html-ats'){
   const result=await fetchHtmlAts(company,now);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='sap-unify'){
   const result=await fetchSapUnify(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='ukg'){
   const result=await fetchUkg(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='oracle'){
   const result=await fetchOracle(company,now);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='workday'){
   const result=await fetchWorkday(company,now);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='successfactors'){
   const result=await fetchSuccessFactors(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='jibe'){
   const result=await fetchJibe(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else if(company.provider==='smartrecruiters'){
   const result=await fetchSmartRecruiters(company);entries=result.entries;fetched=result.fetched;closed=result.closed;
  }else{
   const {jobs:raw}=await ats.fetchBoard(company.provider,company.board,{timeoutMs:15000,maxRetries:2});fetched=raw.length;
   entries=raw.map(r=>{const normalized=ats.normalize(company.provider,[r],company.name)[0];if(normalized&&company.provider==='greenhouse'){const url=greenhouseLink(company.board,r.id);normalized.applyUrl=url;normalized.jobUrl=url;}return {raw:r,normalized};});
  }
  const unique=new Map();
  for(const {raw,normalized,endDate} of entries){if(!normalized)continue;const j=normalizeJob(company,raw,normalized,now);if(j){if(endDate)j.deadlineAt=endDate+'T23:59:59Z';unique.set(j.externalId,j);}}
  const jobs=[...unique.values()];
  console.log(`${company.name} (${company.board}): ${fetched} fetched, ${jobs.length} accepted, ${closed} closed`);
  return {company,jobs,error:null,report:{company:company.name,board:company.board,provider:company.provider,fetched,closed,accepted:jobs.length,checkedAt:now,error:null}};
 }catch(e){const error=String(e.message).slice(0,1000);console.log(`${company.name}: ${error}`);return {company,jobs:[],error,report:{company:company.name,board:company.board,checkedAt:now,error}};}
}
// Fetch distinct company boards in bounded batches, with sequential pagination per board.
for(let i=0;i<companies.length;i+=3){
 const batch=await Promise.allSettled(companies.slice(i,i+3).map(collect));
 for(const result of batch){if(result.status==='rejected')throw result.reason;results.push(result.value);}
}
const dir=ingestionDir(process.argv.slice(2));await mkdir(dir,{recursive:true});
await writeFile(resolve(dir,'latest.sql'),`-- Public ATS catalog fetched ${now}. Trusted SQL Editor fallback.\nbegin;\nset local standard_conforming_strings = on;\n${results.map(r=>sourceSQL(r.company,r.jobs,now,r.error)).join('\n')}\ncommit;\n`);
await writeFile(resolve(dir,'latest-batches.json'),JSON.stringify({fetchedAt:now,batches:results.map(({company,jobs,error})=>({company,jobs,error}))}));
await writeFile(resolve(dir,'latest-report.json'),JSON.stringify(results.map(r=>r.report),null,2)+'\n');
console.log(JSON.stringify({report:results.map(r=>r.report),sqlFile:'work/ingestion/latest.sql'},null,2));
if(!process.env.JOBOS_SYNC_DRIVER&&results.some(r=>r.error))process.exitCode=1;
