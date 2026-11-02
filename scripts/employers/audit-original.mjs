// Read-only public entry-point audit. Reachable pages are not verified feeds.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {parseDocument,DomUtils} from 'htmlparser2';
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const cohort=await read('src/data/original-employer-cohort.json'),directory=await read('src/data/employers-ca.json'),sources=await read('scripts/ingestion/companies.json');
const out='work/employer-audit';await mkdir(out,{recursive:true});const results=[];
const configured=e=>sources.filter(s=>s.name===e.name||e.aliases.includes(s.name));
async function inspect(e){const d=directory.find(d=>d.id===e.id);const boards=configured(e);if(boards.length)return {...e,status:'configured',boards:boards.map(s=>`${s.provider}:${s.board}`),pages:[]};
 const pages=[];for(const url of [...new Set([d?.careerUrl,d?.website].filter(Boolean))]){try{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});const html=(await r.text()).slice(0,2500000);const doc=parseDocument(html);const links=DomUtils.findAll(n=>n.type==='tag'&&n.name==='a'&&!!n.attribs.href,doc.children).map(n=>{try{return {url:new URL(n.attribs.href,r.url).href,text:DomUtils.textContent(n).replace(/\s+/g,' ').trim().slice(0,100)};}catch{return null;}}).filter(x=>x&&/^https?:/.test(x.url)&&/career|recruit|job|emploi|carri[eè]re|vacanc/i.test(x.text+' '+x.url)&&!/linkedin|facebook|twitter|instagram/.test(x.url));
 const platforms=['myworkdayjobs.com','greenhouse.io','lever.co','ashbyhq.com','smartrecruiters.com','icims.com','oraclecloud.com','successfactors','ultipro','adp.com','dayforce','taleo.net','phenompeople'].filter(p=>(html+r.url).includes(p));pages.push({url:r.url,http:r.status,platforms,careerLinks:[...new Map(links.map(l=>[l.url,l])).values()].slice(0,30)});
 }catch(error){pages.push({url,error:error.name});}}
 return {...e,status:pages.some(p=>p.http===200)?'needs-adapter-or-feed-verification':'entry-access-failed',pages};}
const pending=[...cohort].sort((a,b)=>Number(b.actuarialEmployerEvidence)-Number(a.actuarialEmployerEvidence));
for(let i=0;i<pending.length;i+=6){const settled=await Promise.allSettled(pending.slice(i,i+6).map(inspect));for(const r of settled){if(r.status==='rejected')throw r.reason;results.push(r.value);}await writeFile(`${out}/original-cohort.json`,JSON.stringify({checkedAt:new Date().toISOString(),note:'Entry point audit only; HTTP 200 does not establish a working ingestion feed.',results},null,2)+'\n');console.log(`Audited ${results.length}/${cohort.length}`);}
console.log(JSON.stringify({total:results.length,configured:results.filter(r=>r.status==='configured').length,accessibleNeedsVerification:results.filter(r=>r.status==='needs-adapter-or-feed-verification').length,entryAccessFailed:results.filter(r=>r.status==='entry-access-failed').length}));
