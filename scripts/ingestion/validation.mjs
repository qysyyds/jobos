import {stableId} from './pipeline.mjs';
export function sourceCheckpointsMatch(sources,batches,fetchedAt){
 const expected=Date.parse(fetchedAt);
 if(!Number.isFinite(expected)||!batches.length)return false;
 const ids=new Set(batches.map(b=>stableId(`source:${b.company.provider}:${b.company.board}`)));
 if(ids.size!==batches.length)return false;
 return sources.filter(s=>ids.has(s.id)&&s.last_error===null&&Date.parse(s.last_success_at)===expected).length===ids.size;
}

export function selectedReplayStable(first,second,batches){
 const sourceIds=new Set(batches.map(b=>stableId(`source:${b.company.provider}:${b.company.board}`)));
 const jobIds=new Set(batches.flatMap(b=>b.jobs.map(j=>j.id)));
 const rows=(snapshot,table,ids)=>snapshot[table].filter(r=>ids.has(r.id)).sort((a,b)=>a.id.localeCompare(b.id));
 const firstJobs=rows(first,'jobs',jobIds),secondJobs=rows(second,'jobs',jobIds),firstSources=rows(first,'sources',sourceIds),secondSources=rows(second,'sources',sourceIds);
 return firstJobs.length===jobIds.size&&secondJobs.length===jobIds.size&&firstSources.length===sourceIds.size&&secondSources.length===sourceIds.size&&JSON.stringify(firstJobs)===JSON.stringify(secondJobs)&&JSON.stringify(firstSources)===JSON.stringify(secondSources);
}
