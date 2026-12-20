export function candidates(markdown){
 const result=[];
 let name;
 for(const line of markdown.replaceAll('\u00a0',' ').split('\n')){
  const [,company,title,city,term]=line.split('|').map(s=>s.trim());
  if(!company||!term)continue;
  if(company!=='↳')name=company.replaceAll('*','');
  const link=line.match(/https:\/\/coawp\.com\/go\/([a-f0-9-]{36})\?from=github-(tech|business|finance)/);
  const season=term.match(/^(Winter|Summer).*?2027/);
  if(!name||!link||!season||/requires? french/i.test(title)||/^(RBC|Teck|FanDuel|Lyft|Scotiabank)$/i.test(name))continue;
  if(!/data |analytics|insights|business analy|business technology analyst|business intelligence|operations analyst|reporting|sales operations|revenue operations|customer success operations|pricing analy|forecasting/i.test(title))continue;
  const length=term.match(/<sub>(.*?)<\/sub>/)?.[1];
  if(length&&!/\b4\b/.test(length)&&!(season[1]==='Winter'&&/\b8\b/.test(length)))continue;
  const text=s=>s.replace(/<br.*/i,'').replace(/<[^>]+>/g,'').trim();
  result.push({name:text(name),title:text(title)+' · '+season[1]+' 2027'+(length?' · '+text(length):''),city:text(city),link:link[0],key:'coawp-'+link[1]});
 }
 return result;
}
export function destination(raw){
 if(!raw)return;
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port)return;
 if(/\.(myworkdayjobs\.com|icims\.com|oraclecloud\.com|bamboohr\.com|applytojob\.com|greenhouse\.io)$/.test(u.hostname)||
 ['jobs.ashbyhq.com','careers.cn.ca','jobs.smartrecruiters.com','jobs.grainger.com','careers.arcresources.com','www.coveo.com','apply.workable.com','jobs.lever.co'].includes(u.hostname))return u.href;
}
export async function discovery(read,save,coveoConfirmed=false){
 const seen=new Set(), errors=[];
 for(const group of ['Tech','Business','Finance']){
  try{
   const md=await read('https://raw.githubusercontent.com/coawp-com/Canadian-'+group+'-Internships-2027/main/README.md');
   if(!md.includes('coawp.com/go/'))throw Error('unexpected index format');
   for(const j of candidates(md)){
    const id=[j.name,j.title,j.city].join('|');
    if(seen.has(id))continue;
    try{
     const r=await fetch(j.link,{redirect:'manual',signal:AbortSignal.timeout(9000)});
     if(r.status===404||r.status===410)continue;
     if(r.status<300||r.status>=400)throw Error('redirect HTTP '+r.status);
     const url=destination(r.headers.get('location'));
     if(!url)continue;
     if(j.name==='Coveo'&&url==='https://www.coveo.com/en/company/careers/open-positions?gh_jid=8827727002'){
      if(coveoConfirmed)continue;
      j.key='cov8827727002';
     }
     if(/bhcd7JN3Lw|61D0F5E0CF|kawartha\.bamboohr\.com\/careers\/(683|687|694)\b/.test(url))continue;
     await save(j.name,j.key,j.title,j.city,url,'[Index] Coawp · '+group+' 加拿大实习清单。请在雇主官网确认是否仍开放、语言要求和任期。',null,j.key==='cov8827727002'?'8827727002':url.includes('_R-4895')?'R-4895':'');
     seen.add(id);
    }catch(e){errors.push(j.name+' '+e.message)}
   }
  }catch(e){errors.push(group+' '+e.message)}
 }
 if(errors.length)throw Error(errors.join(', '));
}
