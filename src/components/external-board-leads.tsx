'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {Card} from '@/components/ui/card';
import {createClient} from '@/lib/supabase/client';
import boards from '@/data/external-job-boards.json';
type Lead={id:string;source:string;sourceId:string;title:string;url:string;term:string;published:number;until:number;kind:'index'|'rss';location?:string};
type Check={time:number;status:string;matches:number};
type Feed={rows:Lead[];checks:Record<string,Check>};
function trustedLink(j:Lead){
 try{const u=new URL(j.url);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(j.kind==='index'?u.hostname==='news.google.com'&&u.pathname.startsWith('/rss/articles/'):['weworkremotely.com','www.weworkremotely.com'].includes(u.hostname)&&u.pathname.startsWith('/remote-jobs/'))}catch{return false}
}
export function ExternalBoardLeads({term,user}:{term:string;user:string}){
 const [feed,setFeed]=useState<Feed>();
 const [loaded,setLoaded]=useState(false);
 const [error,setError]=useState(false);
 const [source,setSource]=useState('all');
 useEffect(()=>{
  let active=true;
  async function load(){
   const {data,error}=await createClient().from('saved_searches').select('filters').eq('user_id',user).eq('name','jobos:external:boards:v1').maybeSingle();
   if(active){setError(!!error);setFeed(data?.filters as Feed);setLoaded(true)}
  }
  void load();window.addEventListener('focus',load);
  return()=>{active=false;window.removeEventListener('focus',load)};
 },[user]);
 const sources=boards.filter(b=>b.mode==='index'||b.mode==='rss');
 const rows=(feed?.rows??[]).filter(j=>trustedLink(j)&&j.until>Date.now()&&(term==='All'||term===j.term)&&(source==='all'||source===j.sourceId)).sort((a,b)=>b.published-a.published);
 return <Card className="mb-4">
 <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Waterloo external board leads · {rows.length}</h2><Link href="/opportunities#external-job-boards" className="text-sm text-primary underline">All source links →</Link></div>
 <p className="mt-2 text-sm text-muted-foreground">Public RSS and public search indexes, checked by the cloud schedule. RSS is attributed to its publisher; search-index results may be stale, duplicated or outside Canada. Confirm employer, location and open status before applying. These are not counted as verified catalog vacancies.</p>
 <label className="mt-3 block text-sm">Filter source <select className="ml-2 rounded border p-2" value={source} onChange={e=>setSource(e.target.value)}><option value="all">All external boards</option>{sources.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
 {!loaded?<p className="mt-3 text-sm">Loading…</p>:error?<p className="mt-3 text-sm">Unable to load external leads.</p>:!feed?<p className="mt-3 text-sm">Waiting for the first completed cloud sync.</p>:!rows.length?<p className="mt-3 text-sm">No unexpired leads match these filters.</p>:null}
 <details className="mt-3"><summary className="cursor-pointer text-sm font-medium">Source checks ({sources.length})</summary>
 <div className="mt-2 space-y-1">{sources.map(b=>{const c=feed?.checks?.[b.id];return <p key={b.id} className="text-xs text-muted-foreground">{b.name} · {c?({searched:'Checked',partial:'Partial',blocked:'Unavailable'}[c.status]??'Unknown'):'Not yet checked'}{c?' · '+c.matches+' matches · '+new Date(c.time).toLocaleString():''}</p>})}</div></details>
 {rows.map(j=><div key={j.id} className="mt-3 border-t pt-2 text-sm"><p className="text-xs text-muted-foreground">{j.term} 2027 · {j.source} · {j.kind==='rss'?'Public RSS':'Index lead'}{j.location?' · '+j.location:''}</p><a className="font-medium text-primary underline" href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a></div>)}
 </Card>;
}
