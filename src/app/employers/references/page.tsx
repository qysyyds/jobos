import Link from 'next/link';
import entries from '@/data/actuarial-employer-references.json';
import {SECTOR_LABELS} from '@/lib/employer-taxonomy.mjs';
import {PageHeading} from '@/components/page-heading';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
export default function Page(){return <>
 <PageHeading eyebrow="Employer references" title="85项精算雇主 · 来源对照表" description="逐项对照JobOS名称与加拿大精算协会原目录名称。"><Button variant="outline" asChild><Link href="/employers">返回雇主筛选</Link></Button></PageHeading>
 <Card className="mb-5"><p className="text-sm leading-6">主来源：<a className="text-primary underline" href="https://www.cia-ica.ca/actuaries/actuarial-employers/" target="_blank" rel="noopener noreferrer">加拿大精算协会（CIA）Actuarial employers 官方目录 ↗</a>。该目录是聘用具CIA会员资格精算师的机构的非穷尽名单，不代表当前有实习或适合个人的岗位。</p><p className="mt-3 text-sm leading-6">CIA原页87个名称在JobOS整理为85项：CUMIS归入Co-operators、RSA归入Intact；Buck显示为Gallagher、Economical Insurance显示为Definity。集团归并是JobOS的目录整理决定，并非法律实体合并认定；业务分类也是JobOS标签。<Link className="text-primary underline" href="/employers#employer-references">查看名称整理的官方参考文献 →</Link></p></Card>
 <div className="overflow-x-auto rounded-xl border bg-white"><table className="w-full text-left text-sm"><caption className="p-4 text-left text-muted-foreground">共 {entries.length} 项 · “CIA原目录名称”保留原始命名</caption><thead className="bg-slate-50"><tr>{['编号','JobOS雇主名称','公司类型（JobOS）','CIA原目录名称','证据链接'].map(t=><th key={t} scope="col" className="p-3 font-semibold">{t}</th>)}</tr></thead><tbody>{entries.map(e=><tr key={e.number} className="border-t"><td className="p-3">{e.number}</td><th scope="row" className="p-3 font-medium">{e.name}</th><td className="p-3">{SECTOR_LABELS[e.sector]}</td><td className="p-3">{e.originals.join('；')}</td><td className="p-3"><a className="whitespace-nowrap text-primary underline" href={e.source} target="_blank" rel="noopener noreferrer">CIA原文 ↗</a></td></tr>)}</tbody></table></div>
 </>;}
