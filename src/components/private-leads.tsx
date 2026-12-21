'use client';
import {useEffect,useState} from 'react';
import {createClient} from '@/lib/supabase/client';
import {Card} from '@/components/ui/card';
type Lead={source:string;id:string;title:string;company:string;location:string;term:string;url:string;until:number;deadline?:string};
type Feed={rows:Lead[];checks:Record<string,{time:number;status:string}>};
export function PrivateLeads({term,user}:{term:string;user:string}){
 const [feed,set]=useState<Feed>();
 const [error,fail]=useState(false);
 useEffect(()=>{
  let active=true;
  async function load(){
   const {data,error}=await createClient().from('saved_searches').select('filters').eq('user_id',user).eq('name','jobos:data:private:v1').maybeSingle();
   if(active){fail(!!error);set(data?.filters as Feed)}
  }
  void load(); window.addEventListener('focus',load);
  return ()=>{active=false;window.removeEventListener('focus',load)};
 },[user]);
 const rows=(feed?.rows??[]).filter(j=>j.until>Date.now()&&(term==='All'||term===j.term)).sort((a,b)=>b.term.localeCompare(a.term)||(a.deadline??'z').localeCompare(b.deadline??'z'));
 return <Card className="mb-4"><h2 className="font-semibold">私人职位线索 · {rows.length} 条待核实</h2>
 <p className="my-2 text-sm">每 6 小时计划检索公开索引和 WaterlooWorks。需本机在线，校内岗位需登录。以下线索单独计数，可能与官网重复。</p>
 <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">{error?'读取失败':Object.entries(feed?.checks??{}).map(([source,c])=><span key={source}>{source} · {c.status==='login'?'待登录':c.status==='blocked'?'访问受限':'已搜索'} · {new Date(c.time).toLocaleString()}</span>)}</div>
 {rows.map(j=><div key={j.source+j.id} className="mt-3 border-t pt-2 text-sm">
 <p>{j.term} 2027 · {j.company} · {j.location} · {j.source} #{j.id}{j.deadline?' · 截止 '+new Date(j.deadline).toLocaleString():''}</p>
 {/^https:\/\/(ca\.linkedin\.com|ca\.indeed\.com|waterlooworks\.uwaterloo\.ca)\//.test(j.url)&&<a className="font-medium text-primary underline" href={j.url} target="_blank" rel="noopener noreferrer">{j.title} ↗</a>}
 </div>)}</Card>
}
