import {createClient} from '@supabase/supabase-js';
import {readFileSync} from 'node:fs';
const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY);
const {data:{users},error}=await db.auth.admin.listUsers({perPage:2});
if(error||users.length!==1)throw Error('Single-owner workspace required');
const user_id=users[0].id,name='jobos:data:private:v1';
const table=()=>db.from('saved_searches');
const read=async()=> (await table().select('filters').eq('user_id',user_id).eq('name',name).maybeSingle().throwOnError()).data?.filters??{};
const old=await read(),now=Date.now();
const rows=new Map((old.rows||[]).filter(j=>j.until>now).map(j=>[j.source+j.id,j]));
const checks=old.checks||{};
const input=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const [source,{status,jobs=[]}] of Object.entries(input)){
 if(!['LinkedIn','Indeed','Direct','Full-Cycle'].includes(source)||!['searched','login','blocked'].includes(status))throw Error('Unexpected source/status');
 checks[source]={time:now,status};
 if(status!=='searched')continue;
 for(const {id,title,company,location,term,deadline,closed} of jobs){
  const campus=['Direct','Full-Cycle'].includes(source);
  if(typeof id!=='string'||!(source==='LinkedIn'?/^\d{8,12}$/:campus?/^\d{5,8}$/:/^[0-9a-f]{16}$/).test(id))throw Error('Invalid ID');
  const key=source+id;
  if(closed){rows.delete(key);continue}
  if(!['Winter','Summer'].includes(term)||![title,company,location].every(v=>typeof v==='string'&&v.trim()&&v.length<=220))throw Error('Invalid lead');
  const until=Math.min(now+72*3600000,Date.parse(term==='Winter'?'2027-02-01':'2027-06-01'),deadline?Date.parse(deadline):Infinity);
  if(!(until>now)){rows.delete(key);continue}
  const url=campus?'https://waterlooworks.uwaterloo.ca/myAccount/co-op/'+(source==='Direct'?'direct':'full')+'/jobs.htm':source==='Indeed'?'https://ca.indeed.com/viewjob?jk='+id:'https://ca.linkedin.com/jobs/view/'+id;
  rows.set(key,{source,id,title,company,location,term,url,until,deadline,first:rows.get(key)?.first??now});
 }
}
const filters={checks,rows:[...rows.values()]};
await table().upsert({user_id,name,filters},{onConflict:'user_id,name'}).throwOnError();
const result=await read();
if(result.rows.length!==rows.size||result.rows.some(j=>rows.get(j.source+j.id)?.first!==j.first))throw Error('Replay mismatch');
console.log('Verified private leads',result.rows.length,result.rows.map(j=>j.source+' '+j.id));
