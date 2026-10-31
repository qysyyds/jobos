import {stableId} from './pipeline.mjs';
export function sourceCheckpointsMatch(sources,batches,fetchedAt){
 const expected=Date.parse(fetchedAt);
 if(!Number.isFinite(expected)||!batches.length)return false;
 const ids=new Set(batches.map(b=>stableId(`source:${b.company.provider}:${b.company.board}`)));
 if(ids.size!==batches.length)return false;
 return sources.filter(s=>ids.has(s.id)&&s.last_error===null&&Date.parse(s.last_success_at)===expected).length===ids.size;
}
