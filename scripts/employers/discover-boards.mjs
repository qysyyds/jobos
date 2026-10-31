import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('../../',import.meta.url)).replace(/\/$/,'');
const rows=JSON.parse(await readFile(base+'/src/data/employers-ca.json','utf8'));
const configured=JSON.parse(await readFile(base+'/scripts/ingestion/companies.json','utf8'));
const out=base+'/work/employer-discovery';await mkdir(out,{recursive:true});
function clean(s){return s.replaceAll('\\/','/').replaceAll('\\u002F','/').replaceAll('&amp;','&').replaceAll('&#038;','&').replaceAll('&quot;','"');}
function boards(text,url){const found=[];const patterns=[
 ['workday',/https?:\/\/([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com\/(?:[a-z]{2}-[A-Z]{2}\/)?([a-zA-Z0-9_-]+)/g,m=>`${m[1]}/${m[2]}/${m[3]}`],
 ['greenhouse',/https?:\/\/(?:job-boards|boards)\.greenhouse\.io\/(?:embed\/job_board\?for=)?([a-zA-Z0-9_-]+)/g,m=>m[1]],
 ['ashby',/https?:\/\/jobs\.ashbyhq\.com\/([a-zA-Z0-9_-]+)/g,m=>m[1]],
 ['lever',/https?:\/\/jobs\.lever\.co\/([a-zA-Z0-9_-]+)/g,m=>m[1]],
 ['smartrecruiters',/https?:\/\/(?:careers|jobs)\.smartrecruiters\.com\/([a-zA-Z0-9_-]+)/g,m=>m[1]],
 ['workable',/https?:\/\/(?:apply\.workable\.com\/([a-zA-Z0-9_-]+)|([a-zA-Z0-9_-]+)\.workable\.com)/g,m=>m[1]||m[2]],
 ['recruitee',/https?:\/\/([a-zA-Z0-9_-]+)\.recruitee\.com/g,m=>m[1]],
 ['pinpoint',/https?:\/\/([a-zA-Z0-9_-]+)\.pinpointhq\.com/g,m=>m[1]],
 ];
 for(const [provider,re,board] of patterns)for(const m of clean(text+' '+url).matchAll(re))found.push({provider,board:board(m),observedUrl:m[0],evidenceUrl:url});
 return found.filter(b=>!['api','www','embed','static','External_Career_Site'].includes(b.board));
}
const cache=new Map();
async function get(url){if(cache.has(url))return cache.get(url);const promise=(async()=>{try{const r=await fetch(url,{signal:AbortSignal.timeout(14000),headers:{'User-Agent':'JobOS public careers source discovery'}});const html=clean((await r.text()).slice(0,2500000));return {url:r.url,status:r.status,html};}catch(e){return {url,status:null,error:e.name,html:''};}})();cache.set(url,promise);return promise;}
const results=[];let completed=0;let saving=Promise.resolve();
async function collect(e){
 if(configured.some(c=>c.name===e.name||e.aliases.includes(c.name)))return;
 const queue=[e.careerUrl,e.website].filter(Boolean),seen=new Set(),candidates=[],pages=[];const platforms=new Set();
 for(let i=0;i<queue.length&&pages.length<4;i++){
  const u=queue[i];if(seen.has(u)||!u.startsWith('http'))continue;seen.add(u);
  const initial=boards('',u);candidates.push(...initial);
  const d=await get(u);pages.push({url:d.url,status:d.status,error:d.error});
  if(!d.html)continue;
  const stem=e.id.replace(/[^a-z0-9-]/g,'');await writeFile(`${out}/${stem}-${pages.length}.html`,d.html);
  candidates.push(...boards(d.html,d.url));
  for(const marker of ['icims.com','dayforcehcm.com','dayforce.com','oraclecloud.com','successfactors','ultipro.com','taleo.net','phenompeople','adp.com','applytojob.com','bamboohr.com','JobPosting','myavanti.ca','recruitingbypaycor.com'])if(d.html.includes(marker)||d.url.includes(marker))platforms.add(marker);
  const anchors=[...d.html.matchAll(/<(?:a|iframe)\b[^>]*(?:href|src)=["']([^"']+)["'][^>]*>([\s\S]*?)(?:<\/a>|$)/gi)].map(m=>{try{return {url:new URL(clean(m[1]),d.url).href,text:m[2].replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim().slice(0,150)};}catch{return null;}}).filter(Boolean);
  const officialHosts=new Set([e.website,e.careerUrl].filter(Boolean).map(u=>new URL(u).hostname));
  const options=anchors.filter(a=>{const host=new URL(a.url).hostname;return officialHosts.has(host)||/^(jobs|careers|recruiting)\./.test(host)||/myworkdayjobs\.com|greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|icims\.com|taleo\.net|successfactors|oraclecloud\.com|ultipro\.(com|ca)/.test(host);}).filter(a=>/career|carri[eè]re|search.*jobs|job.*search|view.*(jobs|opportunit)|current.*(vacanc|opportunit)|open.*(positions|roles)|join.*team|recruit|emplois|see all jobs/i.test(a.text+' '+a.url)&&!/(linkedin|facebook|twitter|instagram|privacy|cookie|mailto|\.pdf|job-alert|talent-community)/i.test(a.url));
  for(const a of options.sort((a,b)=>Number(/search|vacanc|open.positions|view.jobs/i.test(b.text+' '+b.url))-Number(/search|vacanc|open.positions|view.jobs/i.test(a.text+' '+a.url)))){candidates.push(...boards('',a.url));if(!seen.has(a.url)&&!a.url.endsWith('#')&&queue.length<14)queue.push(a.url);}
 }
 const unique=[...new Map(candidates.map(c=>[c.provider+':'+c.board,c])).values()];
 results.push({name:e.name,id:e.id,website:e.website,sector:e.sector,candidates:unique,platforms:[...platforms],pages});completed++;
 if(completed%10===0)console.log(`Discovered ${completed} employers; ${results.filter(r=>r.candidates.length).length} with supported ATS candidates`);
 const snapshot=JSON.stringify(results,null,2)+'\n';saving=saving.then(()=>writeFile(out+'/discovery.json',snapshot));await saving;
}
const pending=rows.filter(e=>!configured.some(c=>c.name===e.name||e.aliases.includes(c.name)));
for(let i=0;i<pending.length;i+=8){const settled=await Promise.allSettled(pending.slice(i,i+8).map(collect));for(const r of settled)if(r.status==='rejected')console.log('Discovery error',r.reason.message);}
console.log(JSON.stringify({employers:results.length,supportedCandidates:results.filter(r=>r.candidates.length).length,byPlatform:Object.fromEntries([...new Set(results.flatMap(r=>r.platforms))].map(p=>[p,results.filter(r=>r.platforms.includes(p)).length]))}));
