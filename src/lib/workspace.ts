import { createClient } from '@/lib/supabase/client';
export const statuses = ['draft','applied','screening','assessment','interview','offer','rejected','withdrawn'] as const;
export type Status = typeof statuses[number];
export type CatalogJob = {id:string; title:string; location:string; workplace:string; employment_type:string; description:string; apply_url:string; company_id:string; posted_at:string|null; last_seen_at:string; ingested_at?:string; category:string|null; is_active:boolean; deadline_at:string|null; expires_at:string|null};
export type Saved = {job_id:string};
export type State = {job_id:string; ignored_at:string|null};
export type TrackedApplication = {id:string; job_id:string; status:Status; notes:string; applied_at:string|null};
export type History = {id:string; application_id:string; type:string; from_status:Status|null; to_status:Status|null; note:string|null; occurred_at:string};
async function loadCatalog(){
 const db=createClient();const jobs:CatalogJob[]=[];
 for(let offset=0;;offset+=500){
  const result=await db.from('jobs').select('*').order('ingested_at',{ascending:false}).order('id').range(offset,offset+499);
  if(result.error)throw new Error(result.error.message);
  jobs.push(...result.data as CatalogJob[]);
  if(result.data.length<500)return {data:jobs,error:null};
 }
}
export async function loadWorkspace() {
  const db=createClient();
  const {data:{user},error:authError}=await db.auth.getUser();
  if(authError || !user) throw new Error('Please sign in to open your workspace.');
  const results=await Promise.all([
    loadCatalog(),
    db.from('companies').select('id,name,industry'),
    db.from('saved_jobs').select('job_id').eq('user_id',user.id),
    db.from('user_job_states').select('job_id,ignored_at').eq('user_id',user.id),
    db.from('applications').select('id,job_id,status,notes,applied_at').eq('user_id',user.id).order('created_at',{ascending:false}),
    db.from('application_events').select('id,application_id,type,from_status,to_status,note,occurred_at').eq('user_id',user.id).order('occurred_at',{ascending:true}),
    db.from('job_sources').select('id,company_id,provider,board_key,last_checked_at,last_success_at,last_error').eq('enabled',true)
  ]);
  for(const r of results) if(r.error) throw new Error(r.error.message);
  return {userId:user.id,jobs:results[0].data as CatalogJob[], companies:results[1].data as {id:string;name:string;industry:string|null}[],saved:results[2].data as Saved[],states:results[3].data as State[],applications:results[4].data as TrackedApplication[],events:results[5].data as History[],sources:results[6].data as {id:string;company_id:string;provider:string;board_key:string;last_checked_at:string|null;last_success_at:string|null;last_error:string|null}[]};
}
export type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;
