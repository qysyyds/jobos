'use client';
import {useState} from 'react';
import Link from 'next/link';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import boards from '@/data/external-job-boards.json';

const modes:Record<string,string>={existing:'Existing index',index:'Scheduled index (unverified leads)',rss:'Public RSS adapter',manual:'External link only'};
const priority:Record<string,string>={high:'Start here',medium:'Explore',low:'Specialized'};
const categories=[...new Set(boards.map(b=>b.category))];
const ordered=[...boards].sort((a,b)=>['high','medium','low'].indexOf(a.priority)-['high','medium','low'].indexOf(b.priority)||a.name.localeCompare(b.name));
export function ExternalJobBoards(){
 const [query,setQuery]=useState('');
 const [category,setCategory]=useState('all');
 const [mode,setMode]=useState('all');
 const [focus,setFocus]=useState(false);
 const filtered=ordered.filter(b=>(category==='all'||b.category===category)&&(mode==='all'||mode===b.mode)&&(!focus||b.priority==='high')&&[b.name,b.description,b.category].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
 return <section id="external-job-boards" className="mt-8 scroll-mt-4">
 <h2 className="mb-2 text-xl font-semibold">Waterloo external job boards · 校外招聘源</h2>
 <p className="mb-4 text-sm text-muted-foreground">Explore {boards.length} Waterloo-recommended sources. Index results and RSS postings appear separately from verified employer jobs. A source with no matching posts may still be accessible.</p>
 <Card className="mb-4">
 <div className="grid gap-3 md:grid-cols-3">
 <label className="text-sm">Search sources<input className="mt-1 w-full rounded-lg border p-2" value={query} onChange={e=>setQuery(e.target.value)} placeholder="e.g. internship, finance"/></label>
 <label className="text-sm">Category<select className="mt-1 w-full rounded-lg border p-2" value={category} onChange={e=>setCategory(e.target.value)}><option value="all">All categories</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
 <label className="text-sm">Connection<select className="mt-1 w-full rounded-lg border p-2" value={mode} onChange={e=>setMode(e.target.value)}><option value="all">All sources</option>{Object.entries(modes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 </div>
 <div className="mt-3 flex flex-wrap items-center gap-3">
 <Button size="sm" variant={focus?'default':'outline'} onClick={()=>setFocus(!focus)} aria-pressed={focus}>Student / analytics priority</Button>
 <Button size="sm" variant="ghost" onClick={()=>{setQuery('');setCategory('all');setMode('all');setFocus(false)}}>Clear filters</Button>
 <Link className="text-sm text-primary underline" href="/data-internships">Open synchronized internship leads →</Link>
 </div>
 </Card>
 <p role="status" className="mb-3 text-sm text-muted-foreground">{filtered.length} / {boards.length} sources · {boards.filter(b=>b.mode==='index'||b.mode==='rss').length} new automatic adapters configured; see internship leads for check status</p>
 <div className="grid gap-3 xl:grid-cols-2">
 {filtered.map(b=><Card className="p-4" key={b.id}>
 <div className="flex flex-wrap items-start justify-between gap-2"><a href={b.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">{b.name} ↗</a><span className="rounded border px-2 py-1 text-xs">{priority[b.priority]}</span></div>
 <p className="mt-2 text-sm text-muted-foreground">{b.description}</p>
 <div className="mt-3 flex flex-wrap gap-2 text-xs"><span className="rounded bg-slate-100 px-2 py-1">{b.category}</span><span className="rounded bg-slate-100 px-2 py-1">{modes[b.mode]}</span></div>
 </Card>)}
 </div>
 {!filtered.length&&<Card>No matching sources.</Card>}
 <p className="mt-4 text-sm text-muted-foreground">External postings are not pre-approved for co-op credit. Check the original employer, deadlines and <a className="text-primary underline" href="https://uwaterloo.ca/co-operative-education/find-job/external/aoj" target="_blank" rel="noopener noreferrer">Arrange Own Job requirements</a>.</p>
 </section>;
}
