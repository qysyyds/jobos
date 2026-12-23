'use client';
import {useCallback,useEffect,useState} from 'react';
import {PrivateLeads} from '@/components/private-leads';
import {ExternalBoardLeads} from '@/components/external-board-leads';
import Link from 'next/link';
import directory from '@/data/employers-ca.json';
import originalCohort from '@/data/original-employer-cohort.json';
import sourceLinks from '@/data/employer-source-links.json';
import registry from '../../scripts/ingestion/companies.json';
import {buildEmployerIndex,resolveCompanyTaxonomy,matchesDiscoverTaxonomy,jobRoleIds} from '@/lib/discover-taxonomy.mjs';
import {ROLE_CATEGORIES,SECTOR_LABELS} from '@/lib/employer-taxonomy.mjs';
import {DiscoverFilters} from '@/components/discover-filters';
import {studyReasons,isStudyInternship,qualificationSignals} from '@/lib/study-focus.mjs';
import {useRouter} from 'next/navigation';
import {createClient} from '@/lib/supabase/client';
import {loadWorkspace,statuses,type Workspace,type Status} from '@/lib/workspace';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {PageHeading} from '@/components/page-heading';

const employerIndex=buildEmployerIndex(directory,originalCohort,registry,sourceLinks);
import {dataTerm} from '@/lib/data-term';
type View = 'Dashboard'|'Discover'|'Saved'|'Applications'|'Analytics';
export function WorkspaceView({view,dataInternships=false}:{view:View;dataInternships?:boolean}){
 const [term,setTerm]=useState('All');
 const router=useRouter();const [data,setData]=useState<Workspace|null>(null);
 const [error,setError]=useState('');const [loading,setLoading]=useState(true);const [busy,setBusy]=useState(false);
 const [query,setQuery]=useState('');const [type,setType]=useState('all');const [ignored,setIgnored]=useState(false);
 const [affiliation,setAffiliation]=useState('all');const [employerSector,setEmployerSector]=useState('all');const [roleDirection,setRoleDirection]=useState('all');
 const [studyOnly,setStudyOnly]=useState(false);
 const [companyFilter,setCompanyFilter]=useState('all');
 const [samples,setSamples]=useState(false);
 const [page,setPage]=useState(1);const [pendingOnly,setPendingOnly]=useState(true);
 useEffect(()=>{setPage(1);},[query,type,ignored,affiliation,employerSector,roleDirection,studyOnly,companyFilter,samples,pendingOnly]);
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
 const appliedIds=new Set(submitted.map(a=>a.job_id));
 const pending=(j:Workspace['jobs'][number])=>j.is_active&&(!j.expires_at||Date.parse(j.expires_at)>=Date.now())&&!hidden.has(j.id)&&!appliedIds.has(j.id)&&!j.apply_url.startsWith('https://example.com/');
 const now=Date.now();
 const pool=dataInternships?data.jobs.filter(j=>{
   const season=dataTerm(j,now);
   return season && (term==='All'||season===term);
 }).sort((a,b)=>Number(dataTerm(a,now)==='Summer')-Number(dataTerm(b,now)==='Summer')||
 (a.deadline_at??'z').localeCompare(b.deadline_at??'z')):data.jobs;
 const available=pool.filter(pending);
 const pendingTotal=available.length;
 const recent=(j:Workspace['jobs'][number])=>!!j.ingested_at&&now-Date.parse(j.ingested_at)<72*3600000;
 const latest=available.reduce((time,j)=>Math.max(time,Date.parse(j.last_seen_at)||0),0);
 const companyTaxonomy=new Map(data.companies.map(c=>[c.id,resolveCompanyTaxonomy(c,employerIndex,data.sources)]));
 const metadata=(id:string)=>companyTaxonomy.get(id)||{name:company(id),affiliation:'other',sectors:[],shared:false,matched:false};
 function resetDiscover(){setTerm("All");setQuery('');setType('all');setIgnored(false);setStudyOnly(false);setCompanyFilter('all');setSamples(false);setAffiliation('all');setEmployerSector('all');setRoleDirection('all');setPendingOnly(true);setPage(1);}
 const filteredJobs=pool.filter(j=>(view!=='Discover'||matchesDiscoverTaxonomy(j,metadata(j.company_id),{affiliation,sector:employerSector,role:roleDirection,query}))&&(!studyOnly||isStudyInternship(j))&&(companyFilter==='all'||j.company_id===companyFilter)&&(view==='Saved'||(j.is_active&&(!j.expires_at||Date.parse(j.expires_at)>=Date.now())))&&(view==='Saved'||samples||!j.apply_url.startsWith('https://example.com/'))&&(view!=='Saved'||saved.has(j.id))&&(view==='Saved'||ignored||!hidden.has(j.id))&&(type==='all'||j.employment_type===type)&&(view==='Discover'||`${j.title} ${company(j.company_id)} ${j.location}`.toLowerCase().includes(query.toLowerCase()))).filter(j=>view!=='Discover'||!pendingOnly||pending(j));
 const pages=Math.max(1,Math.ceil(filteredJobs.length/10));
 const currentPage=Math.min(page,pages);
 const visibleJobs=filteredJobs.slice((currentPage-1)*10,currentPage*10);
 const matchedPending=filteredJobs.filter(pending).length;

 return <><PageHeading eyebrow="Your workspace" title={dataInternships?'Data Internships':view} description="Canadian opportunities from company job boards · Your changes are stored in your account."/>
 {dataInternships&&<Card className="mb-4">
 <h2 className="font-semibold">数据分析实习 · Canada 2027</h2>
 <p className="my-3 text-sm">Winter 优先，同学期按截止日排序。每 6 小时计划更新。请在官网确认任期与截止日。</p>
 <p className="mb-3 text-sm text-muted-foreground">所选范围待投 {pendingTotal} · 近 72 小时新收录 {available.filter(recent).length} · 索引待核实 {available.filter(j=>j.description.startsWith('[Index]')).length}
 {latest>0&&<> · 最近看到岗位 {new Date(latest).toLocaleString('en-CA',{timeZone:'America/Toronto',dateStyle:'short',timeStyle:'short'})}（多伦多）</>}</p>
 <div className="flex flex-wrap gap-2">{['All','Winter','Summer'].map(t=><Button key={t} size="sm" aria-pressed={term===t} variant={term===t?'default':'outline'} onClick={()=>{setTerm(t);setPage(1)}}>{t} · {data.jobs.filter(j=>pending(j)&&dataTerm(j,now)&&(t==='All'||dataTerm(j,now)===t)).length}</Button>)}</div></Card>}
 {dataInternships&&<><ExternalBoardLeads term={term} user={data.userId}/><PrivateLeads term={term} user={data.userId}/></>}
 {error&&<Card className="mb-4 border-red-300"><p role="alert">{error}</p></Card>}
 {(view==='Dashboard'||view==='Analytics')?<>
 <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[['Pending jobs',pendingTotal],['Saved jobs',data.saved.length],['Applications sent',submitted.length],['Reached interview',interviews.size],['Reached offer',offers.size]].map(([label,value])=><Card key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-4 text-3xl font-semibold">{value}</p></Card>)}</div>
 <Card className="mt-6"><h2 className="font-semibold">Application progress</h2><p className="my-4 text-sm">Interview rate: {submitted.length?((interviews.size/submitted.length)*100).toFixed(1):'0'}% · Based on recorded interview events.</p><div className="flex flex-wrap gap-4">{statuses.map(s=><p key={s} className="rounded bg-slate-50 p-3 text-sm">{s}: {data.applications.filter(a=>a.status===s).length}</p>)}</div><Link href="/discover" className="mt-6 inline-block text-primary">Explore jobs →</Link></Card>
 </>:view==='Applications'?<div className="space-y-4">{!data.applications.length&&<Card>No applications yet. Mark a job as applied in Discover.</Card>}{data.applications.map(a=><Card key={a.id}><h2 className="font-semibold">{jobName(a.job_id)}</h2><p className="my-2 text-xs text-muted-foreground">{a.applied_at?`Applied ${new Date(a.applied_at).toLocaleString()}`:'Draft'} · {data.jobs.find(j=>j.id===a.job_id)?.apply_url.startsWith('https://example.com/')?'Sample role':'Company job board'}</p><label className="text-sm">Status <select aria-label={`Status for ${jobName(a.job_id)}`} disabled={busy} value={a.status} className="m-2 rounded border p-2" onChange={e=>{const status=e.target.value as Status;void mutate(()=>db.from('applications').update({status}).eq('id',a.id).eq('user_id',uid));}}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label><label className="my-4 block text-sm">Notes<textarea className="mt-2 block w-full rounded border p-3" value={drafts[a.id]??a.notes} onChange={e=>setDrafts(d=>({...d,[a.id]:e.target.value}))}/></label><Button size="sm" variant="outline" disabled={busy||(drafts[a.id]??a.notes)===a.notes} onClick={()=>void mutate(()=>db.from('applications').update({notes:drafts[a.id]??a.notes}).eq('id',a.id).eq('user_id',uid))}>Save notes</Button><h3 className="mt-6 text-sm font-semibold">History</h3><ol className="mt-3 space-y-2 text-xs text-muted-foreground">{data.events.filter(e=>e.application_id===a.id).map(e=><li key={e.id}>{new Date(e.occurred_at).toLocaleString()} · {e.type.replaceAll('_',' ')}{e.to_status?` → ${e.to_status}`:''}{e.note?` · ${e.note}`:''}</li>)}</ol></Card>)}</div>:<>
 {view==='Discover'&&!dataInternships&&<Card className="mb-4"><h2 className="text-sm font-semibold">岗位来源 · {data.sources.length} 个招聘板</h2><p className="mt-2 text-xs text-muted-foreground">最近同步有 {data.sources.filter(s=>s.last_error).length} 个来源异常，可能缺少新岗位。第三方索引线索请在官网核实。云端每6小时同步，最近结果可在下方展开查看。</p><details className="mt-3"><summary className="cursor-pointer text-sm">查看最近同步结果</summary>{data.sources.map(s=><p key={s.id} className="mt-2 text-xs">{company(s.company_id)} · {s.provider} · {s.board_key} · {s.last_success_at?`Last successful fetch ${new Date(s.last_success_at).toLocaleString()}`:'Not fetched yet'}{s.last_error?' · '+(/HTTP (403|429)/.test(s.last_error)?'访问受限，保留上次结果':'更新失败，保留上次结果'):''}</p>)}</details></Card>}{view==='Discover'?<DiscoverFilters affiliation={affiliation} sector={employerSector} role={roleDirection} query={query} company={companyFilter} type={type} pendingOnly={pendingOnly} studyOnly={studyOnly} samples={samples} ignored={ignored} companies={data.companies.filter(c=>data.jobs.some(j=>j.company_id===c.id&&!j.apply_url.startsWith('https://example.com/'))).sort((a,b)=>a.name.localeCompare(b.name))} onAffiliation={setAffiliation} onSector={setEmployerSector} onRole={setRoleDirection} onQuery={setQuery} onCompany={setCompanyFilter} onType={setType} onPending={setPendingOnly} onStudy={setStudyOnly} onSamples={setSamples} onIgnored={setIgnored} onReset={resetDiscover}/>:<div className="mb-5 flex flex-wrap gap-3"><input aria-label="Search jobs" placeholder="Search title, company, or location…" value={query} onChange={e=>setQuery(e.target.value)} className="min-w-60 flex-1 rounded border p-3 text-sm"/><select aria-label="Employment type" value={type} onChange={e=>setType(e.target.value)} className="rounded border p-3 text-sm"><option value="all">All types</option><option value="co-op">Co-op</option><option value="internship">Internship</option></select></div>}
 <p role="status" className="mb-4 text-sm text-muted-foreground">{view==='Discover'?`待投总数：${pendingTotal} · 筛选后待投：${matchedPending} · 匹配岗位：${filteredJobs.length} · 显示 ${filteredJobs.length?(currentPage-1)*10+1:0}–${Math.min(currentPage*10,filteredJobs.length)} · 每页10个`:`Matching results: ${filteredJobs.length} · Showing ${filteredJobs.length?(currentPage-1)*10+1:0}–${Math.min(currentPage*10,filteredJobs.length)}`}</p>
 {view==='Discover'&&<p className="mb-4 text-xs text-muted-foreground">待投 = 有效、未过期、未忽略且未标记已投递的岗位；待投总数不含示例。</p>}
 <div className="space-y-3">{visibleJobs.map(j=>{
 const sample=j.apply_url.startsWith('https://example.com/');
 const applied=data.applications.some(a=>a.job_id===j.id&&a.applied_at);
 return <Card key={j.id}><p className="text-xs text-muted-foreground">{dataInternships&&<strong>{dataTerm(j,now)} 2027 · {recent(j)&&'新收录 · '}</strong>}{company(j.company_id)} · {sample?'Sample role, not a verified opening':j.description.startsWith('[Index]')?'第三方索引 · 待核实':j.apply_url.includes('linkedin.com/')?'LinkedIn · 待核实':'Company job board'}</p><h2 className="my-2 font-semibold">{j.title}</h2>{view==='Discover'&&<div className="mb-3 flex flex-wrap gap-2 text-xs"><span className="rounded bg-slate-100 px-2 py-1">{metadata(j.company_id).affiliation==='actuarial'?(metadata(j.company_id).shared?'CIA品牌关联 · 共享板':'精算雇主 · CIA列名'):'其他相关／待核实'}</span>{metadata(j.company_id).sectors.map(sector=><span key={sector} className="rounded bg-slate-100 px-2 py-1">{SECTOR_LABELS[sector]}</span>)}{ROLE_CATEGORIES.filter(r=>jobRoleIds(j).includes(r.id)).map(r=><span key={r.id} className="rounded border px-2 py-1">{r.label}</span>)}</div>}{!sample&&studyReasons(j).length>0&&<p className="mb-2 text-xs text-primary">Related areas: {studyReasons(j).join(" · ")} · Keyword-based, check eligibility</p>}{!sample&&qualificationSignals(j).map(note=><p key={note} className="mb-2 text-xs font-medium text-amber-800">{note}</p>)}<p className="text-sm text-muted-foreground">{j.location} · {j.workplace} · {j.employment_type} · {j.category??'Other'}</p><p className="mt-2 text-xs text-muted-foreground">{sample?'Test fixture':`Posted: ${j.posted_at?new Date(j.posted_at).toLocaleDateString():'Not provided'} · Last seen: ${new Date(j.last_seen_at).toLocaleString()}${j.deadline_at?` · Deadline: ${j.deadline_at.slice(0,10)} (confirm on company site)`:''}`}</p>{!sample&&Date.now()-Date.parse(j.last_seen_at)>48*3600*1000&&<p className="mt-2 text-xs text-amber-700">Not refreshed in over 48 hours; check availability on the company site.</p>}<details className="mt-3 text-sm"><summary>Job description</summary><p className="mt-3 whitespace-pre-wrap leading-6">{j.description||'See the company posting for details.'}</p></details><div className="mt-5 flex flex-wrap gap-2"><Button size="sm" variant={saved.has(j.id)?'outline':'default'} disabled={busy} onClick={()=>void mutate(()=>saved.has(j.id)?db.from('saved_jobs').delete().eq('user_id',uid).eq('job_id',j.id):db.from('saved_jobs').insert({user_id:uid,job_id:j.id}))}>{saved.has(j.id)?'Unsave':'Save'}</Button><Button size="sm" variant="outline" disabled={busy} onClick={()=>void mutate(()=>db.from('user_job_states').upsert({user_id:uid,job_id:j.id,ignored_at:hidden.has(j.id)?null:new Date().toISOString()},{onConflict:'user_id,job_id'}))}>{hidden.has(j.id)?'Restore':'Ignore'}</Button><Button size="sm" variant="outline" disabled={busy||applied} onClick={()=>void mutate(()=>db.from('applications').upsert({user_id:uid,job_id:j.id,status:'applied'},{onConflict:'user_id,job_id',ignoreDuplicates:true}))}>{applied?'Applied':'Mark applied'}</Button>{/^https?:\/\//.test(j.apply_url)&&!j.apply_url.startsWith('https://example.com/')&&<a href={j.apply_url} target="_blank" rel="noopener noreferrer" className="p-2 text-sm text-primary">Open application ↗</a>}</div></Card>;
 })}{!filteredJobs.length&&<Card>No matching jobs. Try adjusting your filters.</Card>}</div>
 <nav aria-label="Job pagination" className="mt-6 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={currentPage<=1} onClick={()=>setPage(currentPage-1)}>Previous</Button><label className="text-sm">Page <select aria-label="Page number" value={currentPage} onChange={e=>setPage(Number(e.target.value))} className="mx-2 rounded border p-2">{Array.from({length:pages},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select>of {pages}</label><Button variant="outline" disabled={currentPage>=pages} onClick={()=>setPage(currentPage+1)}>Next</Button></nav></>}
 </>;
}
