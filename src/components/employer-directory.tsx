"use client";
import {useEffect,useState} from 'react';
import Link from 'next/link';
import entries from '@/data/employers-ca.json';
import sourceLinks from '@/data/employer-source-links.json';
import originalCohort from '@/data/original-employer-cohort.json';
import sources from '../../scripts/ingestion/companies.json';
import {employerSources} from '@/lib/employer-coverage.mjs';
import {SECTOR_LABELS,ROLE_CATEGORIES,employerRoleIds,matchesEmployerTaxonomy} from '@/lib/employer-taxonomy.mjs';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {PageHeading} from '@/components/page-heading';
type Employer={id:string;name:string;aliases:string[];website:string;careerUrl:string|null;sector:string;roles:string;sourceUrl:string;evidence:string;reviewedAt:string;careerCheck?:{status:string};linkCheck?:{status:string}};
const employers=entries as Employer[];
const originalById=new Map(originalCohort.map(e=>[e.id,e]));
const actuarial=(e:{id:string})=>originalById.get(e.id)?.actuarialEmployerEvidence===true;
const automated=(e:Employer)=>employerSources(e,sources,sourceLinks);
const originalConnected=originalCohort.filter(e=>employerSources(e,sources,sourceLinks).length>0).length;
const actuarialCohort=originalCohort.filter(e=>e.actuarialEmployerEvidence);
const actuarialConnected=actuarialCohort.filter(e=>employerSources(e,sources,sourceLinks).length>0).length;
const sectors=Object.keys(SECTOR_LABELS);
const references=[
 {label:'CIA：精算雇主原目录（名单证据）',url:'https://www.cia-ica.ca/actuaries/actuarial-employers/'},
 {label:'Gallagher：完成收购 Buck 的公告',url:'https://investor.ajg.com/news/news-details/2023/Arthur-J.-Gallagher--Co.-Completes-Acquisition-of-Buck/default.aspx'},
 {label:'Definity：品牌与 Economical 名称说明',url:'https://www.definityfinancial.com/English/about-us/our-brands/default.aspx'},
 {label:'Intact：完成 RSA 收购的公告',url:'https://newsroom.intactfc.com/2021-06-01-Intact-Financial-Corporation-and-Tryg-A-S-complete-acquisition-of-RSA-Insurance-Group-plc'},
 {label:'CUMIS：Co-operators 集团所有权披露',url:'https://www-cumis.cooperators.ca/en/cumis/consumer-disclosure'}
];
const selectStyle='w-full rounded-lg border border-border bg-white p-3 text-sm';
export function EmployerDirectory(){
 const [affiliation,setAffiliation]=useState('actuarial');
 const [scope,setScope]=useState('all');
 const [query,setQuery]=useState('');
 const [sector,setSector]=useState('all');
 const [role,setRole]=useState('all');
 const [coverage,setCoverage]=useState('all');
 const [page,setPage]=useState(1);
 useEffect(()=>setPage(1),[query,sector,role,coverage,scope,affiliation]);
 function inScope(e:Employer){return (scope==='all'||originalById.has(e.id))&&(coverage==='all'||(coverage==='automated'?automated(e).length>0:coverage==='manual'?automated(e).length===0:([e.linkCheck?.status,e.careerCheck?.status].some(s=>s!==undefined&&!['reachable','api-verified'].includes(s)))));}
 const filters={affiliation,sector,role,query};
 const filtered=employers.filter(e=>inScope(e)&&matchesEmployerTaxonomy(e,filters,actuarial(e)));
 const roleCount=(id:string)=>employers.filter(e=>inScope(e)&&matchesEmployerTaxonomy(e,{...filters,role:id},actuarial(e))).length;
 const pages=Math.max(1,Math.ceil(filtered.length/20)),current=Math.min(page,pages);
 const roleLabels=(e:Employer)=>ROLE_CATEGORIES.filter(r=>employerRoleIds(e).includes(r.id)).map(r=>r.label);
 function reset(){setAffiliation('all');setScope('all');setQuery('');setSector('all');setRole('all');setCoverage('all');setPage(1);}
 function download(){
  const fields=['雇主','精算关联','公司类型','岗位方向（探索标签）','原岗位关键词','官网','招聘入口','名单证据链接','证据说明','同步覆盖'];
  const quote=(s:unknown)=>'"'+String(s??'').replaceAll('"','""')+'"';
  const csv='\uFEFF'+[fields,...filtered.map(e=>[e.name,actuarial(e)?'CIA列名精算雇主':'其他相关／精算证据待核实',SECTOR_LABELS[e.sector],roleLabels(e).join('；'),e.roles,e.website,e.careerUrl,e.sourceUrl,e.evidence,automated(e).length?'已配置招聘源':'仅目录'])].map(r=>r.map(quote).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='jobos-filtered-employers.csv';a.click();URL.revokeObjectURL(url);
 }
 return <>
  <PageHeading eyebrow="Employer directory" title="雇主目录" description="按精算关联、公司类型和岗位方向，找到你要查看的公司。">
   <Button variant="outline" asChild><a href="#employer-references">参考文献与名单来源</a></Button>
   <Button variant="outline" onClick={download}>导出筛选结果</Button>
  </PageHeading>
  <div className="mb-6 grid gap-4 sm:grid-cols-3">{[['原名单已覆盖',`${originalConnected} / ${originalCohort.length}`],['CIA精算雇主 · 已覆盖',`${actuarialConnected} / ${actuarialCohort.length}`],['当前筛选公司',filtered.length]].map(([label,value])=><Card key={label}><p className="text-xs text-muted-foreground">{label}</p><p className="mt-3 text-3xl font-semibold">{value}</p></Card>)}</div>
  <Card className="mb-5">
   <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-semibold">筛选公司</h2><Button size="sm" variant="ghost" onClick={reset}>清除全部筛选</Button></div>
   <fieldset className="mt-4"><legend className="mb-2 text-sm font-medium">1 · 精算关联</legend><div className="flex flex-wrap gap-2">{[['actuarial',`精算雇主 · CIA列名 (${actuarialCohort.length})`],['other',`其他相关／待核实 (${employers.length-actuarialCohort.length})`],['all',`全部公司 (${employers.length})`]].map(([value,label])=><Button key={value} size="sm" variant={affiliation===value?'default':'outline'} aria-pressed={affiliation===value} onClick={()=>setAffiliation(value)}>{label}</Button>)}</div></fieldset>
   <p className="mt-2 text-xs leading-5 text-muted-foreground">“其他相关／待核实”不是认定公司没有精算业务，只表示尚未取得相同的名单证据。</p>
   <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
    <label className="space-y-2 text-sm font-medium"><span>2 · 公司类型</span><select aria-label="Employer sector" className={selectStyle} value={sector} onChange={e=>setSector(e.target.value)}><option value="all">全部公司类型</option>{sectors.map(s=><option key={s} value={s}>{SECTOR_LABELS[s]}</option>)}</select></label>
    <label className="space-y-2 text-sm font-medium"><span>3 · 岗位方向</span><select aria-label="Employer role category" className={selectStyle} value={role} onChange={e=>setRole(e.target.value)}><option value="all">全部岗位方向</option>{ROLE_CATEGORIES.map(r=><option key={r.id} value={r.id}>{r.label} ({roleCount(r.id)})</option>)}</select></label>
    <label className="space-y-2 text-sm font-medium"><span>公司名称或关键词</span><input aria-label="Search employers" className={selectStyle} placeholder="例如：Sun Life、养老金、数据分析" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label className="space-y-2 text-sm font-medium"><span>招聘源覆盖</span><select aria-label="Employer coverage" className={selectStyle} value={coverage} onChange={e=>setCoverage(e.target.value)}><option value="all">全部覆盖状态</option><option value="automated">已配置招聘源</option><option value="manual">仅目录／手动查看</option><option value="review">入口需要复核</option></select></label>
    <label className="space-y-2 text-sm font-medium"><span>名单范围</span><select aria-label="Employer cohort" className={selectStyle} value={scope} onChange={e=>setScope(e.target.value)}><option value="all">全部目录</option><option value="original">仅原始288项名单</option></select></label>
   </div>
   <p className="mt-4 text-xs leading-5 text-muted-foreground">岗位方向是根据目录已有关键词整理的探索标签，可一家公司对应多个方向；不是当前在招岗位或个人资格保证。查看实际职位请前往 <Link href="/discover" className="text-primary underline">Discover</Link>。</p>
  </Card>
  <p role="status" aria-live="polite" className="mb-4 text-sm text-muted-foreground">共 {filtered.length} 家匹配公司 · 当前显示 {filtered.length?(current-1)*20+1:0}–{Math.min(current*20,filtered.length)} · 每页20家</p>
  <div className="grid gap-4 xl:grid-cols-2">{filtered.slice((current-1)*20,current*20).map(e=><Card key={e.id}>
   <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-semibold">{e.name}</h2><span className="rounded bg-slate-100 px-2 py-1 text-xs">{automated(e).length?'已配置招聘源':'仅目录'}</span></div>
   <div className="mt-3 flex flex-wrap gap-2"><span className={`rounded px-2 py-1 text-xs ${actuarial(e)?'bg-teal-50 text-teal-800':'bg-slate-100 text-slate-600'}`}>{actuarial(e)?'精算雇主 · CIA列名':'其他相关 · 精算证据待核实'}</span><span className="rounded bg-slate-100 px-2 py-1 text-xs">{SECTOR_LABELS[e.sector]||e.sector}</span></div>
   {e.aliases.length>0&&<p className="mt-2 text-xs text-muted-foreground">原名／关联名称：{e.aliases.join(' · ')}</p>}
   <p className="mt-4 text-xs font-medium">可探索的岗位方向</p><div className="mt-2 flex flex-wrap gap-2">{roleLabels(e).map(label=><span key={label} className="rounded border px-2 py-1 text-xs">{label}</span>)}</div>
   <p className="mt-3 text-xs leading-5 text-muted-foreground">{actuarial(e)?'名单证据：CIA官方精算雇主目录列名；不代表当前有实习空缺。':e.evidence}</p>
   <div className="mt-4 flex flex-wrap gap-4 text-sm text-primary">{e.careerUrl&&<a href={e.careerUrl} target="_blank" rel="noopener noreferrer">官方招聘入口 ↗</a>}<a href={e.website} target="_blank" rel="noopener noreferrer">公司官网 ↗</a><a href={e.sourceUrl} target="_blank" rel="noopener noreferrer">{actuarial(e)?'CIA名单证据 ↗':'目录证据来源 ↗'}</a></div>
   {sourceLinks.filter(l=>l.employerId===e.id).map(l=><p key={l.board} className="mt-3 text-xs leading-5 text-muted-foreground">{l.note}</p>)}
   {automated(e).length>0&&<p className="mt-3 text-xs text-muted-foreground">已配置 {automated(e).length} 个招聘板；实际同步岗位与最近结果见 Discover。集团共享招聘板不等于独立品牌招聘板。</p>}
  </Card>)}</div>
  {!filtered.length&&<Card><p>没有匹配公司。可以取消公司类型或岗位方向筛选。</p><Button variant="outline" className="mt-3" onClick={reset}>清除全部筛选</Button></Card>}
  <nav aria-label="Employer pagination" className="my-6 flex flex-wrap items-center gap-3"><Button variant="outline" disabled={current===1} onClick={()=>setPage(current-1)}>上一页</Button><label className="text-sm">第 <select aria-label="Employer page" className="mx-2 rounded border p-2" value={current} onChange={e=>setPage(Number(e.target.value))}>{Array.from({length:pages},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select>页，共 {pages} 页</label><Button variant="outline" disabled={current===pages} onClick={()=>setPage(current+1)}>下一页</Button></nav>
  <Card id="employer-references" className="mb-5 scroll-mt-6"><h2 className="font-semibold">参考文献与名单来源</h2><p className="mt-3 text-sm leading-6">精算雇主的主来源是加拿大精算协会（CIA）官方目录：这是聘用具CIA会员资格精算师的机构的非穷尽名单。原页87个名称在JobOS整理为85项，不是加拿大全部雇主，也不是85个完全独立企业集团。</p><ul className="mt-3 space-y-2 text-sm">{references.map((r,i)=><li key={r.url}><a className="text-primary underline" href={r.url} target="_blank" rel="noopener noreferrer">[{i+1}] {r.label} ↗</a></li>)}</ul><p className="mt-3 text-xs leading-5 text-muted-foreground">整理规则：Buck归入Gallagher，Economical对应Definity，CUMIS归入Co-operators，RSA归入Intact。公司类型和岗位方向是JobOS分类，不是CIA官方分类。精算覆盖包含3个MMC共享招聘板品牌；其他相关公司不因此被认定为“没有精算业务”。</p><Link className="mt-3 inline-block text-sm text-primary underline" href="/employers/references">在网站查看完整85项名称与来源对照表 →</Link></Card>
  <details className="rounded-xl border bg-white p-5"><summary className="cursor-pointer font-semibold">政府学生招聘渠道</summary><div className="mt-3 space-y-2 text-sm"><p><a className="text-primary underline" href="https://www.canada.ca/en/public-service-commission/jobs/services/recruitment/students/federal-student-work-program.html" target="_blank" rel="noopener noreferrer">FSWEP 联邦学生人才库 ↗</a>：登记不等于申请具体岗位。</p><p><a className="text-primary underline" href="https://www.canada.ca/en/public-service-commission/jobs/services/recruitment/students/coop-internship.html" target="_blank" rel="noopener noreferrer">Federal Co-op / Internship ↗</a>：部分岗位通过学校项目提供。</p><p><a className="text-primary underline" href="https://www.canada.ca/en/public-service-commission/jobs/services/recruitment/students/research-affiliate-program.html" target="_blank" rel="noopener noreferrer">Research Affiliate Program ↗</a>：按项目核对学术要求。</p></div></details>
 </>;
}
