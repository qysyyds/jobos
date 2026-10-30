'use client';
import {useCallback,useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
import {loadWorkspace,statuses,type Workspace,type Status} from '@/lib/workspace';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {PageHeading} from '@/components/page-heading';

type View = 'Dashboard'|'Discover'|'Saved'|'Applications'|'Analytics';
export function WorkspaceView({view}:{view:View}){
 const router=useRouter();const [data,setData]=useState<Workspace|null>(null);
 const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
 const [query,setQuery]=useState('');const [type,setType]=useState('all');const [ignored,setIgnored]=useState(false);
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const refresh=useCallback(async()=>{const next=await loadWorkspace();setData(next);},[]);
 useEffect(()=>{let active=true;const db=createClient();
  db.auth.getUser().then(async({data:{user}})=>{if(!active)return;if(!user){router.replace('/login');return;}try{const next=await loadWorkspace();if(active)setData(next);}catch(e){if(active)setError(e instanceof Error?e.message:'Could not load your workspace.');}finally{if(active)setLoading(false);}}).catch(()=>{if(active){setError('Could not connect. Please reload to retry.');setLoading(false);}});
  const {data:{subscription}}=db.auth.onAuthStateChange((event)=>{if(event==='SIGNED_OUT'){setData(null);router.replace('/login');}});
  return ()=>{active=false;subscription.unsubscribe();};
 },[router]);
 async function mutate(action:()=>PromiseLike<{error:{message:string}|null}>){if(busy)return;setBusy(true);setError('');try{const {error}=await action();if(error)throw new Error(error.message);await refresh();}catch(e){setError(e instanceof Error?e.message:'Could not save. Please retry.');}finally{setBusy(false);}}
 if(loading)return <p role="status">Opening your workspace…</p>;
 if(!data)return <Card><p role="alert">{error||'Please sign in.'}</p><Link href="/login">Sign in</Link></Card>;
 const db=createClient();const uid=data.userId;
 const saved=new Set(data.saved.map(s=>s.job_id));const hidden=new Set(data.states.filter(s=>s.ignored_at).map(s=>s.job_id));
 const jobName=(id:string)=>data.jobs.find(j=>j.id===id)?.title??'Unavailable job';
 const company=(id:string)=>data.companies.find(c=>c.id===id)?.name??'Unknown company';
 const submitted=data.applications.filter(a=>a.applied_at!==null);
 const reached=(status:Status)=>new Set(data.events.filter(e=>e.to_status===status).map(e=>e.application_id));
 const interviews=reached('interview');const offers=reached('offer');
 return <><PageHeading eyebrow="Your workspace" title={view} description="Sample opportunities for testing · Your changes are stored in your account."/>
 {error&&<Card className="mb-4 border-red-300"><p role="alert">{error}</p></Card>}
 {(view==='Dashboard'||view==='Analytics')?<>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Saved jobs',data.saved.length],['Applications sent',submitted.length],['Reached interview',interviews.size],['Reached offer',offers.size]].map(([label,value])=><Card key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-4 text-3xl font-semibold">{value}</p></Card>)}</div>
 <Card className="mt-6"><h2 className="font-semibold">Application progress</h2><p className="my-4 text-sm">Interview rate: {submitted.length?((interviews.size/submitted.length)*100).toFixed(1):'0'}% · Based on recorded interview events.</p><div className="flex flex-wrap gap-4">{statuses.map(s=><p key={s} className="rounded bg-slate-50 p-3 text-sm">{s}: {data.applications.filter(a=>a.status===s).length}</p>)}</div><Link href="/discover" className="mt-6 inline-block text-primary">Explore sample jobs →</Link></Card>
 </>:view==='Applications'?<div className="space-y-4">{!data.applications.length&&<Card>No applications yet. Mark a sample job as applied in Discover.</Card>}{data.applications.map(a=><Card key={a.id}><h2 className="font-semibold">{jobName(a.job_id)}</h2><p className="my-2 text-xs text-muted-foreground">{a.applied_at?`Applied ${new Date(a.applied_at).toLocaleString()}`:'Draft'} · Sample role</p><label className="text-sm">Status <select aria-label={`Status for ${jobName(a.job_id)}`} disabled={busy} value={a.status} className="m-2 rounded border p-2" onChange={e=>{const status=e.target.value as Status;void mutate(()=>db.from('applications').update({status}).eq('id',a.id).eq('user_id',uid));}}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="my-4 block text-sm">Notes<textarea className="mt-2 block w-full rounded border p-3" value={drafts[a.id]??a.notes} onChange={e=>setDrafts(d=>({...d,[a.id]:e.target.value}))}/></label><Button size="sm" variant="outline" disabled={busy||(drafts[a.id]??a.notes)===a.notes} onClick={()=>void mutate(()=>db.from('applications').update({notes:drafts[a.id]??a.notes}).eq('id',a.id).eq('user_id',uid))}>Save notes</Button><h3 className="mt-6 text-sm font-semibold">History</h3><ol className="mt-3 space-y-2 text-xs text-muted-foreground">{data.events.filter(e=>e.application_id===a.id).map(e=><li key={e.id}>{new Date(e.occurred_at).toLocaleString()} · {e.type.replaceAll('_',' ')}{e.to_status?` → ${e.to_status}`:''}{e.note?` · ${e.note}`:''}</li>)}</ol></Card>)}</div>:<>
 <div className="mb-5 flex flex-wrap gap-3"><input aria-label="Search jobs" placeholder="Search title, company, or location…" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-60 flex-1 rounded border border-border bg-white p-3 text-sm"/><select aria-label="Employment type" value={type} onChange={e=>setType(e.target.value)} className="rounded border p-3 text-sm"><option value="all">All types</option><option value="co-op">Co-op</option><option value="internship">Internship</option></select>{view==='Discover'&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ignored} onChange={e=>setIgnored(e.target.checked)}/>Show ignored</label>}</div>
 <div className="space-y-3">{data.jobs.filter(j=>(view!=='Saved'||saved.has(j.id))&&(view==='Saved'||ignored||!hidden.has(j.id))&&(type==='all'||j.employment_type===type)&&`${j.title} ${company(j.company_id)} ${j.location}`.toLowerCase().includes(query.toLowerCase())).map(j=>{
 const applied=data.applications.some(a=>a.job_id===j.id&&a.applied_at);
 return <Card key={j.id}><p className="text-xs text-muted-foreground">{company(j.company_id)} · Sample role, not a verified opening</p><h2 className="my-2 font-semibold">{j.title}</h2><p className="text-sm text-muted-foreground">{j.location} · {j.workplace} · {j.employment_type}</p><div className="mt-5 flex flex-wrap gap-2"><Button size="sm" variant={saved.has(j.id)?'outline':'default'} disabled={busy} onClick={()=>void mutate(()=>saved.has(j.id)?db.from('saved_jobs').delete().eq('user_id',uid).eq('job_id',j.id):db.from('saved_jobs').insert({user_id:uid,job_id:j.id}))}>{saved.has(j.id)?'Unsave':'Save'}</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void mutate(()=>db.from('user_job_states').upsert({user_id:uid,job_id:j.id,ignored_at:hidden.has(j.id)?null:new Date().toISOString()},{onConflict:'user_id,job_id'}))}>{hidden.has(j.id)?'Restore':'Ignore'}</Button><Button size="sm" variant="outline" disabled={busy||applied} onClick={()=>void mutate(()=>db.from('applications').upsert({user_id:uid,job_id:j.id,status:'applied'},{onConflict:'user_id,job_id',ignoreDuplicates:true}))}>{applied?'Applied':'Mark applied'}</Button>{/^https?:\/\//.test(j.apply_url)&&!j.apply_url.startsWith('https://example.com/')&&<a href={j.apply_url} target="_blank" rel="noopener noreferrer" className="p-2 text-sm text-primary">Open application ↗</a>}</div></Card>;
 })}<p className="py-4 text-sm text-muted-foreground">{!data.jobs.length?'No catalog jobs yet. Sample catalog setup is pending.':'End of results. Try adjusting filters if no jobs appear.'}</p></div></>}
 </>;
}
