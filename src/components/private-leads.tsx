'use client';
import {useEffect,useState} from 'react';
import {createClient} from '@/lib/supabase/client';
import {Card} from '@/components/ui/card';
type Lead={published?:number;source:string;id:string;title:string;company:string;location:string;term:string;url:string;until:number;deadline?:string};
type Feed={rows:Lead[];checks:Record<string,{time:number;status:string}>};
export function PrivateLeads({term,user}:{term:string;user:string}){
 const [feed,set]=useState<Feed>();
 const [cloud,cloudSet]=useState<Feed>();
 const [error,fail]=useState(false);
 useEffect(()=>{
  let active=true;
  async function load(){
   const {data,error}=await createClient().from('saved_searches').select('name,filters').eq('user_id',user).in('name',['jobos:data:private:v1','jobos:data:rss:v1']);
   if(active){fail(!!error);set(data?.find(x=>x.name==='jobos:data:private:v1')?.filters as Feed);cloudSet(data?.find(x=>x.name==='jobos:data:rss:v1')?.filters as Feed)}
  }
  void load(); window.addEventListener('focus',load);
  return ()=>{active=false;window.removeEventListener('focus',load)};
 },[user]);
 const rows=(feed?.rows??[]).filter(j=>j.until>Date.now()&&(term==='All'||term===j.term)).sort((a,b)=>b.term.localeCompare(a.term)||(a.deadline??'z').localeCompare(b.deadline??'z'));
 const groups=new Map<string,Lead[]>();
 for(const j of (cloud?.rows??[]).filter(j=>j.until>Date.now()&&(term==='All'||term===j.term)).sort((a,b)=>b.term.localeCompare(a.term)||(b.published??0)-(a.published??0))){
  const key=j.title.toLowerCase().replace(/[^a-z0-9]/g,'');
  groups.set(key,[...(groups.get(key)??[]),j]);
 }
 return <><Card className="mb-4">
 <details><summary className="cursor-pointer font-semibold">云端职位索引 · {groups.size} 个标题 · 点击展开</summary>
 <p className="my-2 text-sm">GitHub 每 6 小时查询 Google 新闻索引，关机后仍可运行。仅为加拿大站搜索线索，地点和开放状态请查原帖。同名职位合并展示，可能与官网重复。</p>
 {Object.entries(cloud?.checks??{}).map(([source,c])=><p key={source} className="text-xs">{source} · {c.status==='searched'?'已搜索':c.status==='partial'?'部分成功':'访问受限'} · {new Date(c.time).toLocaleString()}</p>)}
 {[...groups].map(([key,list])=><div className="border-t py-2 text-sm" key={key}>{list[0].term} · {list[0].title}
 {list.map(j=>j.url.startsWith('https://news.google.com/rss/articles/')&&<a className="ml-3 underline text-primary" key={j.id} href={j.url} rel="noopener noreferrer" target="_blank">{j.source} ↗</a>)}</div>)}
 </details></Card><Card className="mb-4"><h2 className="font-semibold">私人职位线索 · {rows.length} 条待核实</h2>
 <p className="my-2 text-sm">每 6 小时计划检索公开索引和 WaterlooWorks。需本机在线，校内岗位需登录。以下线索单独计数，可能与官网重复。</p>
 <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{error?'读取失败':Object.entries(feed?.checks??{}).map(([source,c])=><span key={source}>{source} · {c.status==='login'?'待登录':c.status==='blocked'?'访问受限':'已搜索'} · {new Date(c.time).toLocaleString()}</span>)}</div>
 {rows.map(j=><div key={j.source+j.id} className="mt-3 border-t pt-2 text-sm">
 <p>{j.term} 2027 · {j.company} · {j.location} · {j.source} #{j.id}{j.deadline?' · 截止 '+new Date(j.deadline).toLocaleString():''}</p>
 {/^https:\/\/(ca\.linkedin\.com|ca\.indeed\.com|waterlooworks\.uwaterloo\.ca)\//.test(j.url)&&<a className="font-medium text-primary underline" href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a>}
 </div>)}</Card></>
}
