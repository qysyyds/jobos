import test from 'node:test';
import assert from 'node:assert/strict';
import {isCanada,targetRole,normalizeJob,sourceSQL,stableId,sql} from '../scripts/ingestion/pipeline.mjs';
const company={name:'Example',website:'https://example.org',careerUrl:'https://jobs.ashbyhq.com/example',provider:'ashby',board:'example'};
const job={jobId:'requisition-1',title:'Data Analyst Intern',location:'London',employmentType:'Intern',description:'Test',applyUrl:'https://jobs.ashbyhq.com/example/requisition-1/application'};
test('Canada filter handles multiple locations without treating California as Canada',()=>{assert.equal(isCanada('San Francisco, CA'),false);assert.equal(isCanada('Remote US'),false);assert.equal(isCanada('Toronto / San Francisco, CA'),true);assert.equal(isCanada('Québec, Canada'),true);});
test('title matching excludes International/Internal and senior analyst roles',()=>{assert.equal(targetRole('International Tax Manager','FullTime'),false);assert.equal(targetRole('Manager, Internal Controls','FullTime'),false);assert.equal(targetRole('Senior Data Analyst','FullTime'),false);assert.equal(targetRole('Risk Analyst','FullTime'),true);assert.equal(targetRole('Safety Co-op 2027','Intern'),true);});
test('raw secondary locations are retained and missing dates stay unknown',()=>{const r=normalizeJob(company,{location:'London',secondaryLocations:[{location:'Toronto'}]},job,'2026-10-30T04:00:00Z');assert.ok(r);assert.equal(r.location,'London / Toronto');assert.equal(r.postedAt,null);assert.equal(r.workplace,'unknown');});
test('malformed and untrusted apply links are rejected',()=>{assert.equal(normalizeJob(company,{location:'Canada'},{...job,applyUrl:'javascript:alert(1)'},'now'),null);assert.equal(normalizeJob(company,{location:'Canada'},{...job,applyUrl:'https://evil.example/example/job'},'now'),null);});
test('stable IDs deduplicate reruns while preserving distinct requisitions',()=>{const raw={location:'Canada',publishedAt:'2026-10-01T00:00:00Z'};const a=normalizeJob(company,raw,job,'a');const b=normalizeJob(company,raw,job,'b');const c=normalizeJob(company,raw,{...job,jobId:'requisition-2'},'b');assert.equal(a.id,b.id);assert.notEqual(a.id,c.id);assert.match(stableId('x'),/^[a-f0-9-]{36}$/);});
test('SQL escapes job text and failure retains last success without closing jobs',()=>{assert.equal(sql("O'Brien"),"'O''Brien'");const s=sourceSQL(company,[],'2026-10-30',"API unavailable");assert.match(s,/last_success_at=job_sources.last_success_at/);assert.doesNotMatch(s,/update public.jobs|delete from/);});

import {canadaFacet,detailRecord,workdayBoard,collectWorkdayPages} from '../scripts/ingestion/workday.mjs';
const wd={...company,provider:'workday',board:'example/wd3/Campus'};
const listing={title:'Actuarial Co-op',externalPath:'/job/Toronto/Actuarial-Co-op_JR100',locationsText:'2 Locations'};
const info={title:'Actuarial Co-op',jobReqId:'JR100',location:'Toronto, Ontario',additionalLocations:['Waterloo, Ontario'],country:{descriptor:'Canada'},startDate:'2026-10-29',timeType:'Full time',jobDescription:'<p>Pricing</p><script>alert(1)</script>',canApply:true,endDate:'2026-11-04'};
test('Workday country facet supports nested definitions',()=>assert.deepEqual(canadaFacet([{values:[{facetParameter:'Location_Country',values:[{descriptor:'Canada',id:'CA-ID'}]}]}]),{Location_Country:['CA-ID']}));
test('Workday details retain real dates, all locations, plain description and stable requisition',()=>{const d=detailRecord(wd,listing,info,'2026-10-30T04:00:00Z');assert.equal(d.normalized.jobId,'JR100');assert.match(d.raw.location,/Waterloo/);assert.equal(d.raw.publishedAt,'2026-10-29');assert.doesNotMatch(d.normalized.description,/<script>|alert/);const j=normalizeJob(wd,d.raw,d.normalized,'now');assert.ok(j);assert.equal(j.category,'Actuarial');assert.equal(j.employmentType,'co-op');});
test('closed or past-deadline Workday roles are excluded',()=>{assert.equal(detailRecord(wd,listing,{...info,canApply:false},'2026-10-30'),null);assert.equal(detailRecord(wd,listing,{...info,endDate:'2026-10-29'},'2026-10-30'),null);assert.ok(detailRecord(wd,listing,{...info,endDate:'2026-10-30'},'2026-10-30'));});
test('Workday identity merges same-company requisitions across campus boards',()=>{const d=detailRecord(wd,listing,info,'2026-10-30');const a=normalizeJob(wd,d.raw,d.normalized,'now');const other={...wd,board:'example/wd3/Experienced-Jobs'};const d2=detailRecord(other,listing,info,'2026-10-30');const b=normalizeJob(other,d2.raw,d2.normalized,'now');assert.equal(a.id,b.id);});
test('Workday rejects hostile hosts and invalid board paths',()=>{assert.throws(()=>workdayBoard('evil.example/wd3/Campus'));const d=detailRecord(wd,listing,info,'2026-10-30');assert.equal(normalizeJob(wd,d.raw,{...d.normalized,applyUrl:'https://evil.example/Campus/job/test'},'now'),null);});
test('Greenhouse retains structured locations and official links',()=>{const c={...company,provider:'greenhouse',board:'example'};const r=normalizeJob(c,{location:{name:'Cambridge, Ontario, Canada'},first_published:'2026-10-29'},{...job,applyUrl:'https://job-boards.greenhouse.io/example/jobs/123'},'now');assert.ok(r);assert.equal(r.postedAt,'2026-10-29T00:00:00.000Z');});
test('bilingual actuarial and student titles are accepted, managers excluded',()=>{assert.equal(targetRole('Analyste, Actuariat',''),true);assert.equal(targetRole('Stagiaire en actuariat',''),true);assert.equal(targetRole('Directeur, Actuariat',''),false);});

test('Workday pagination ignores misleading page-local totals',async()=>{
 const offsets=[];const jobs=await collectWorkdayPages(async offset=>{offsets.push(offset);return {total:offset?20:177,jobPostings:Array.from({length:offset===40?3:20},(_,i)=>({externalPath:`/job/${offset+i}`}))};});
 assert.equal(jobs.length,43);assert.deepEqual(offsets,[0,20,40]);
});

test('French accented student and senior titles are handled consistently',()=>{assert.equal(targetRole('Étudiant en actuariat',''),true);assert.equal(targetRole('Analyste sénior, actuariat',''),false);});
test('Workday exact-multiple pages stop at the first-page total',async()=>{const offsets=[];const jobs=await collectWorkdayPages(async offset=>{offsets.push(offset);return {total:offset?0:40,jobPostings:Array.from({length:20},(_,i)=>({externalPath:`/job/${offset+i}`}))};});assert.equal(jobs.length,40);assert.deepEqual(offsets,[0,20]);});
test('Workday repeating pages fail rather than claiming complete coverage',async()=>{await assert.rejects(collectWorkdayPages(async()=>({total:200,jobPostings:Array.from({length:20},(_,i)=>({externalPath:`/job/${i}`}))})),/repeated a page/);});
import {studyReasons,isStudyInternship} from '../src/lib/study-focus.mjs';
test('study focus identifies pension and quantitative internships',()=>{assert.equal(isStudyInternship({title:'Student Analyst, Total Portfolio Management',employment_type:'internship'}),true);assert.equal(isStudyInternship({title:'Retirement Actuarial Intern',employment_type:'internship'}),true);assert.equal(isStudyInternship({title:'Intern, Enterprise Risk',employment_type:'internship'}),true);});
test('pension employer perks do not make an HR internship study-related',()=>{assert.deepEqual(studyReasons({title:'HR Intern',description:'We offer a pension, health benefits and paid vacation.'}),[]);assert.equal(isStudyInternship({title:'HR Intern',employment_type:'internship',description:'We offer a pension.'}),false);});
test('degree requirements are evidence, but full-time roles are not internships',()=>{assert.ok(studyReasons({title:'Implementation Intern',description:'Pursuing a degree in statistics, actuarial science or mathematics.'}).length);assert.equal(isStudyInternship({title:'Pension Analyst',employment_type:'full-time'}),false);});
test('pension-scoped sources reject unrelated student work and classify pensions',()=>{const c={...company,scope:'pension-statistics'};assert.equal(normalizeJob(c,{location:'Canada'},{...job,title:'HR Intern',description:'Company benefits include a pension.'},'now'),null);assert.equal(normalizeJob(c,{location:'Canada'},{...job,title:'Pension Actuarial Intern'},'now').category,'Pension');});
import {spawnSync} from 'node:child_process';
test('direct sync rejects a publishable key before network or writes',()=>{const r=spawnSync(process.execPath,['scripts/ingestion/sync.mjs'],{encoding:'utf8',env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:'https://example.supabase.co',NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_test',SUPABASE_SECRET_KEY:'sb_publishable_test'}});assert.equal(r.status,1);assert.match(r.stderr,/No fetch or writes performed/);assert.doesNotMatch(r.stderr,/sb_publishable_test/);});


test('discovery sources require student status and relevant responsibilities',()=>{
 const c={name:'S&P Global',website:'https://www.spglobal.com',provider:'workday',board:'spgi/wd5/SPGI_Careers',scope:'opportunity-discovery',studentOnly:true};
 const make=(title,description='')=>normalizeJob(c,{location:'Toronto, Canada'},{jobId:'123',title,description,jobUrl:'https://spgi.wd5.myworkdayjobs.com/SPGI_Careers/job/Toronto/Role_123',employmentType:'Full time'},'2026-10-30T00:00:00Z');
 assert.ok(make('Ratings Analytical Intern'));
 assert.ok(make('Credit Risk Co-op'));
 assert.ok(make('AI Applications Intern'));
 assert.equal(make('Human Resources Intern'),null);
 assert.equal(make('Credit Risk Analyst'),null);
 assert.equal(make('Marketing Intern','A generous pension benefit.'),null);
});


test('explicit qualification warnings do not turn skill mentions into eligibility', async()=>{
 const {qualificationSignals}=await import('../src/lib/study-focus.mjs');
 assert.deepEqual(qualificationSignals({title:'Intern Analyst, PhD – Systematic Strategies'}),['PhD required — not an undergraduate match']);
 assert.deepEqual(qualificationSignals({title:'Ratings Analytical Intern',description:'Undergraduate students in their penultimate year of study only.'}),['Undergraduate penultimate year only']);
 assert.deepEqual(qualificationSignals({title:'Analyst Intern',description:'Work with PhD researchers; pension benefits.'}),[]);
});


test('new Canadian employer sources retain both relevance and student gates',()=>{
 const c={name:'BMO',website:'https://www.bmo.com',provider:'workday',board:'bmo/wd3/Campus',scope:'canada-employers',studentOnly:true,relevantOnly:true};
 const make=title=>normalizeJob(c,{location:'Toronto, Canada'},{jobId:'B123',title,description:'',jobUrl:'https://bmo.wd3.myworkdayjobs.com/Campus/job/Toronto/Role_B123',employmentType:'Full time'},'2026-10-30T00:00:00Z');
 assert.ok(make('Data Analyst Co-op'));
 assert.equal(make('Human Resources Co-op'),null);
 assert.equal(make('Risk Analyst'),null);
});


import {selectSources,parseShard,ingestionDir} from '../scripts/ingestion/selection.mjs';
import {collectSmartPages} from '../scripts/ingestion/smartrecruiters.mjs';
test('shards partition the registry without omissions or duplicate ownership',()=>{
 const sources=Array.from({length:237},(_,i)=>({provider:'workday',board:`tenant${i}/wd3/Careers`,scope:i%2?'new':'old'}));
 const shards=Array.from({length:10},(_,i)=>selectSources(sources,['--shard',`${i}/10`]));
 assert.equal(shards.flat().length,sources.length);
 assert.equal(new Set(shards.flat().map(c=>c.board)).size,sources.length);
 for(let i=0;i<10;i++)assert.deepEqual(selectSources([...sources].reverse(),['--shard',`${i}/10`]).map(c=>c.board).sort(),shards[i].map(c=>c.board).sort());
 assert.deepEqual(selectSources(sources,['--scope','new','--shard','2/10']),shards[2].filter(c=>c.scope==='new'));
 assert.throws(()=>parseShard(['--shard','10/10']));assert.throws(()=>parseShard(['--shard','0/0']));
 assert.notEqual(ingestionDir(['--shard','1/10']),ingestionDir(['--shard','2/10']));
});
test('SmartRecruiters paginates fully and rejects repeated pages',async()=>{
 const first=Array.from({length:100},(_,i)=>({id:String(i)}));
 const calls=[];const jobs=await collectSmartPages(async offset=>{calls.push(offset);return {totalFound:101,content:offset===0?first:[{id:'100'}]};});
 assert.equal(jobs.length,101);assert.deepEqual(calls,[0,100]);
 await assert.rejects(()=>collectSmartPages(async()=>({totalFound:1000,content:first})),/repeated page/);
});
test('new provider links remain employer-scoped and HTTPS only',()=>{
 for(const [provider,board,url] of [['workable','ellement','https://apply.workable.com/ellement/j/ABC/'],['recruitee','sample','https://sample.recruitee.com/o/data-intern'],['pinpoint','sample','https://sample.pinpointhq.com/en/postings/123'],['smartrecruiters','Sample','https://jobs.smartrecruiters.com/Sample/123']]){
  const c={name:'Sample',website:'https://sample.test',provider,board,studentOnly:true,relevantOnly:true};
  const make=jobUrl=>normalizeJob(c,{location:'Toronto, Canada'},{jobId:'123',title:'Data Intern',description:'',employmentType:'Internship',jobUrl},'2026-10-30T00:00:00Z');
  assert.ok(make(url));assert.equal(make(url.replace('https:','http:')),null);assert.equal(make(url.replace(new URL(url).host,'attacker.test')),null);
 }
});


test('internship-only sources exclude new-grad jobs and hardware title false matches',()=>{
 const c={...company,internshipsOnly:true};
 assert.equal(normalizeJob(c,{location:'Toronto, Canada'},{...job,title:'Machine Learning Engineer New Grad',employmentType:'full-time'},'2026-10-30'),null);
 assert.ok(normalizeJob(c,{location:'Toronto, Canada'},{...job,title:'Machine Learning Intern'},'2026-10-30'));
 assert.deepEqual(studyReasons({title:'Data Center Silicon Hardware Engineering Intern',description:'Electrical engineering degree required.'}),[]);
});


import {sourceCheckpointsMatch} from '../scripts/ingestion/validation.mjs';
test('checkpoint validation compares instants across PostgreSQL timestamp formatting',()=>{
 const company={provider:'workday',board:'example/wd3/Careers'};
 const id=stableId('source:workday:example/wd3/Careers');
 const row={id,last_error:null,last_success_at:'2026-10-31T00:42:50.07+00:00'};
 assert.equal(sourceCheckpointsMatch([row],[{company}],'2026-10-31T00:42:50.070Z'),true);
 assert.equal(sourceCheckpointsMatch([{...row,last_error:'failed'}],[{company}],'2026-10-31T00:42:50.070Z'),false);
 assert.equal(sourceCheckpointsMatch([row],[{company}],'2026-10-31T00:43:00.000Z'),false);
});


import {greenhouseLink} from '../scripts/ingestion/pipeline.mjs';
test('Greenhouse canonical links retain board and job identity for custom-domain boards',()=>{
 assert.equal(greenhouseLink('stripe',8194287),'https://job-boards.greenhouse.io/stripe/jobs/8194287');
 assert.throws(()=>greenhouseLink('stripe/../../other','8194287'));
 assert.throws(()=>greenhouseLink('stripe','javascript:alert(1)'));
 const sources=[{provider:'greenhouse',board:'a',scope:'new'},{provider:'workday',board:'b',scope:'new'}];
 assert.deepEqual(selectSources(sources,['--scope','new','--provider','greenhouse']),[sources[0]]);
});


test('degree and duration signals distinguish explicit constraints from generic titles',async()=>{
 const {qualificationSignals}=await import('../src/lib/study-focus.mjs');
 assert.ok(qualificationSignals({title:"Master's Machine Learning Engineer, Intern"}).some(s=>s.includes("master's-level")));
 assert.ok(qualificationSignals({title:'Engineering Intern (16 Months)'}).some(s=>s.includes('16 months')));
 assert.deepEqual(qualificationSignals({title:'Master Data Analyst Intern'}),[]);
});


import {collectJibePages,jibeIsPublic} from '../scripts/ingestion/jibe.mjs';
import {parseSuccessFactorsList,parseSuccessFactorsDetail} from '../scripts/ingestion/successfactors.mjs';
test('Jibe pagination accounts for language duplicates and preserves the English posting',async()=>{
 const en={req_id:'1',title:'Actuarial Intern',language:'en-us'};const fr={...en,title:'Stage actuariat',language:'fr-ca'};
 const jobs=await collectJibePages(async p=>({totalCount:3,jobs:(p===1?[en,fr]:[{req_id:'2',title:'Pension Intern',language:'en-us'}]).map(data=>({data}))}));
 assert.equal(jobs.length,2);assert.equal(jobs[0].title,'Actuarial Intern');
 await assert.rejects(()=>collectJibePages(async()=>({totalCount:4,jobs:[{data:en}]})),/repeated page/);
 assert.equal(jibeIsPublic({external:false,internal:false,applyable:true,searchable:true,meta_data:{icims:{jps_is_public:true}}}),true);
 assert.equal(jibeIsPublic({meta_data:{icims:{jps_is_public:false}}}),false);
});
test('SAP list parsing follows real pagination and rejects employer-host escapes',()=>{
 const html='<table id="searchresults" aria-label="Search results. Page 1 of 2, Results 1 to 1 of 2"><tr><td><a class="jobTitle-link" href="/job/Toronto/123/">Actuarial Intern</a><a class="jobTitle-link" href="/job/Toronto/123/">Actuarial Intern</a></td></tr></table><a href="?startrow=25" title="Page 2">2</a>';
 const d=parseSuccessFactorsList(html,'https://jobs.example.com/search/?startrow=0');assert.equal(d.jobs.length,1);assert.equal(d.total,2);assert.equal(new URL(d.next).searchParams.get('startrow'),'25');
 assert.throws(()=>parseSuccessFactorsList(html.replaceAll('/job/Toronto/123/','https://evil.test/job/123/'),'https://jobs.example.com/search/'),/Untrusted/);
 assert.throws(()=>parseSuccessFactorsList('<h1>Maintenance</h1>','https://jobs.example.com/search/'),/table not found/);
});
test('SAP microdata retains explicit Canadian locations and posted date',()=>{
 const html='<div itemtype="http://schema.org/JobPosting"><meta itemprop="addressCountry" content="CA"><meta itemprop="addressLocality" content="Winnipeg"><meta itemprop="datePosted" content="2026-10-30"><h1 itemprop="title">Actuarial Intern</h1><span itemprop="description"><p>Studying actuarial science.</p></span></div>';
 const d=parseSuccessFactorsDetail(html,{id:'123',url:'https://jobs.example.com/job/123/'});assert.match(d.raw.location,/Canada/);assert.equal(d.raw.publishedAt,'2026-10-30');assert.equal(d.normalized.title,'Actuarial Intern');assert.match(d.normalized.description,/actuarial science/);
});


test('existing Workday sources keep their original unfiltered search; new focused terms deduplicate',async()=>{
 const {fetchWorkday}=await import('../scripts/ingestion/workday.mjs');
 const calls=[];await fetchWorkday({name:'Existing',board:'existing/wd3/Careers'},'2026-10-30T00:00:00Z',async(url,body)=>{calls.push(body.searchText);return {jobPostings:[],total:0,facets:[]};});assert.deepEqual(calls,['']);
 let details=0;const searches=[];
 const result=await fetchWorkday({name:'PwC',board:'pwc/wd3/Global_Campus_Careers',searchTerms:['actuarial','pension']},'2026-10-30T00:00:00Z',async(url,body)=>{
  if(body){searches.push(body.searchText);return {total:1,facets:[],jobPostings:[{title:'Actuarial Intern',externalPath:'/job/Toronto/Intern_R123'}]};}
  details++;return {jobPostingInfo:{jobReqId:'R123',title:'Actuarial Intern',country:{descriptor:'Canada'},location:'Toronto',jobDescription:'Statistics degree',posted:true,canApply:true}};
 });
 assert.deepEqual(searches,['actuarial','pension']);assert.equal(result.fetched,1);assert.equal(details,1);
});

test('SAP brand-prefixed paths stay on the verified employer host',()=>{
 const html='<table id="searchresults" aria-label="Results 1 to 1 of 1"><a class="jobTitle-link" href="/Tangerine/job/Toronto/123/">Risk Intern</a></table>';
 assert.equal(parseSuccessFactorsList(html,'https://jobs.scotiabank.com/search/').jobs[0].id,'123');
 assert.throws(()=>parseSuccessFactorsList(html.replace('/Tangerine/job/Toronto/123/','https://evil.test/Tangerine/job/Toronto/123/'),'https://jobs.scotiabank.com/search/'),/Untrusted/);
});

import {oracleBoard,collectOraclePages,oracleDetail} from '../scripts/ingestion/oracle.mjs';
test('Oracle pagination follows actual server page sizes and rejects incomplete/repeated results',async()=>{
 const rows=Array.from({length:5},(_,i)=>({Id:String(i+1),Title:'Actuarial Intern'}));const offsets=[];
 const jobs=await collectOraclePages(async offset=>{offsets.push(offset);return {items:[{TotalJobsCount:5,requisitionList:rows.slice(offset,offset+2)}]};});assert.equal(jobs.length,5);assert.deepEqual(offsets,[0,2,4]);
 await assert.rejects(()=>collectOraclePages(async()=>({items:[{TotalJobsCount:5,requisitionList:rows.slice(0,2)}]})),/repeated/);
 await assert.rejects(()=>collectOraclePages(async offset=>({items:[{TotalJobsCount:5,requisitionList:offset?[]:rows.slice(0,2)}]})),/incomplete/);
});
test('Oracle details retain genuine dates, Canadian location, safe site links and reject mismatched IDs',()=>{
 const c={name:'Definity',provider:'oracle',board:'hdks.fa.ca2.oraclecloud.com/CX_1'};const d={Id:'123',Title:'Actuarial Intern',ExternalDescriptionStr:'<p>Pricing models</p>',PrimaryLocation:'Toronto',PrimaryLocationCountry:'CA',ExternalPostedStartDate:'2026-10-30T12:00:00Z'};
 assert.equal(oracleBoard(c.board).site,'CX_1');assert.throws(()=>oracleBoard('evil.test/CX_1'),/Invalid/);
 const e=oracleDetail(c,{Id:'123'},d,'2026-11-01T00:00:00Z');assert.match(e.raw.location,/Canada/);assert.equal(e.raw.publishedAt,d.ExternalPostedStartDate);assert.equal(e.normalized.jobUrl,'https://hdks.fa.ca2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/job/123');assert.doesNotMatch(e.normalized.description,/<p>/);
 assert.throws(()=>oracleDetail(c,{Id:'456'},d,'2026-11-01T00:00:00Z'),/identity/);assert.equal(oracleDetail(c,{Id:'123'},{...d,ExternalPostedEndDate:'2026-10-01T00:00:00Z'},'2026-11-01T00:00:00Z'),null);
 const normalized=normalizeJob(c,e.raw,e.normalized,'2026-11-01T00:00:00Z');assert.ok(normalized);assert.equal(normalizeJob(c,e.raw,{...e.normalized,applyUrl:'https://evil.test/job/123'},'2026-11-01T00:00:00Z'),null);
});

import {collectUnifyPages} from '../scripts/ingestion/sap-unify.mjs';
import {collectUkgPages,parseUkgDetail,ukgBoard} from '../scripts/ingestion/ukg.mjs';
import {parseHtmlAtsList,parsePostingJson} from '../scripts/ingestion/html-ats.mjs';
import {employerSources} from '../src/lib/employer-coverage.mjs';
test('SAP Unify follows advertised index rows, deduplicates requisitions and rejects repeated pages',async()=>{
 const row=id=>({response:{id,unifiedStandardTitle:'Actuarial Intern'}});const result=await collectUnifyPages(async p=>({totalJobs:3,jobSearchResult:p?[row('1')]:[row('1'),row('2')]}));assert.equal(result.length,2);
 await assert.rejects(()=>collectUnifyPages(async()=>({totalJobs:5,jobSearchResult:[row('1')]})),/repeated/);
});
test('UKG validates pagination, board identity and parses data without executing scripts',async()=>{
 const j={Id:'0aa94807-4af1-4b01-a165-7ee0f2ad2c1e',Title:'Actuarial Intern',Description:'x); malicious(); ({'};
 assert.deepEqual(parseUkgDetail('new US.Opportunity.CandidateOpportunityDetail('+JSON.stringify(j)+');evil();'),j);
 assert.throws(()=>parseUkgDetail('new US.Opportunity.CandidateOpportunityDetail({malicious:run()});'),/JSON/);
 assert.throws(()=>ukgBoard('evil.test/COO5000COOP/'+j.Id),/Invalid/);
 await assert.rejects(()=>collectUkgPages(async()=>({totalCount:2,opportunities:[j]})),/repeated/);
});
test('HTML ATS requires real list counts and same-host job URLs',()=>{
 const html='<div class="table-counts">Displaying 1 - 1 of 1 in total</div><a id="link_job_title_1" href="/jobs/actuarial-intern">Actuarial Intern</a>';
 assert.equal(parseHtmlAtsList(html,'https://careers.wtwco.com','wtw').jobs.length,1);
 assert.throws(()=>parseHtmlAtsList(html.replace('/jobs/actuarial-intern','https://evil.test/jobs/a'),'https://careers.wtwco.com','wtw'),/Untrusted/);
 assert.throws(()=>parseHtmlAtsList('<h1>Maintenance</h1>','https://careers.wtwco.com','wtw'),/count missing/);
});
test('Structured job details require location and preserve dates while excluding expired jobs',()=>{
 const posting={"@type":"JobPosting",title:'Actuarial Intern',description:'<p>Actuarial science</p>',datePosted:'2026-11-01',jobLocation:{address:{addressLocality:'Toronto',addressCountry:'CA'}}};
 const html=d=>'<script type="application/ld+json">'+JSON.stringify({'@graph':[d]})+'</script>';
 const r=parsePostingJson(html(posting),'https://careers.wtwco.com/jobs/a','2026-11-01T00:00:00Z');assert.match(r.raw.location,/Canada/);assert.equal(r.raw.publishedAt,'2026-11-01');
 assert.throws(()=>parsePostingJson(html({...posting,jobLocation:null}),'https://careers.wtwco.com/jobs/a','2026-11-01T00:00:00Z'),/location/);
 assert.equal(parsePostingJson(html({...posting,validThrough:'2026-10-01'}),'https://careers.wtwco.com/jobs/a','2026-11-01T00:00:00Z'),null);
});
test('Employer shared-board mapping uses explicit identity and never fuzzy employer names',()=>{
 const e={id:'mercer',name:'Mercer',aliases:[]},sources=[{name:'Marsh',provider:'workday',board:'mmc/wd1/MMC'}],links=[{employerId:'mercer',provider:'workday',board:'mmc/wd1/MMC'}];assert.equal(employerSources(e,sources).length,0);assert.equal(employerSources(e,sources,links).length,1);assert.equal(employerSources({...e,id:'other'},sources,links).length,0);
});

test('Oracle Canada finder is opt-in and preserves previous source requests',async()=>{
 const {fetchOracle}=await import('../scripts/ingestion/oracle.mjs');const calls=[];const fetchData=async url=>{calls.push(url);return {items:[{TotalJobsCount:0,requisitionList:[]}]};};const base={board:'fa-errt-saasfaprod1.fa.ocs.oraclecloud.com/CX_2001'};
 await fetchOracle(base,'2026-11-01',fetchData);assert.doesNotMatch(calls[0],/,location=/);await fetchOracle({...base,searchLocation:'Canada'},'2026-11-01',fetchData);assert.match(calls[1],/,location=Canada/);
});

import {collectAdpPages,adpBoard,adpDetail} from '../scripts/ingestion/adp.mjs';
test('ADP handles server page caps and fails on repeated/incomplete listings',async()=>{
 const jobs=Array.from({length:5},(_,i)=>({itemID:String(i),requisitionTitle:'Actuarial Intern'})),calls=[];const result=await collectAdpPages(async skip=>{calls.push(skip);return {meta:{totalNumber:5},jobRequisitions:jobs.slice(skip,skip+2)};});assert.equal(result.length,5);assert.deepEqual(calls,[0,2,4]);await assert.rejects(()=>collectAdpPages(async()=>({meta:{totalNumber:5},jobRequisitions:jobs.slice(0,2)})),/repeated/);
});
test('ADP verifies detail and tenant identity, ignores server date, and rejects internal jobs',()=>{
 const c={provider:'adp',board:'1813b5f5-505e-4c90-9c6f-49f292293ac6/19000101_000001'},d={itemID:'123_1',requisitionTitle:'Actuarial Intern',requisitionDescription:'<p>Actuarial science</p>',requisitionLocations:[{address:{cityName:'Toronto',countrySubdivisionLevel1:{codeValue:'ON'}}}],customFieldGroup:{dateFields:[{nameCode:{codeValue:'CurrentServerDateTime'},dateValue:'2026-11-01'}],stringFields:[{nameCode:{codeValue:'ExternalJobID'},stringValue:'456'}]}};
 const e=adpDetail(c,{itemID:'123_1'},d);assert.equal(e.raw.publishedAt,null);assert.ok(normalizeJob(c,e.raw,e.normalized,'2026-11-01'));assert.equal(normalizeJob({...c,board:'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/19000101_000001'},e.raw,e.normalized,'2026-11-01'),null);assert.throws(()=>adpDetail(c,{itemID:'other'},d),/identity/);assert.throws(()=>adpBoard('bad/id'),/Invalid/);
 assert.equal(adpDetail(c,{itemID:'123_1'},{...d,customFieldGroup:{...d.customFieldGroup,indicatorFields:[{nameCode:{codeValue:'InternalPostingFlag'},indicatorValue:true}]}}),null);
});

test('Replay comparison tolerates unrelated concurrent source refreshes but detects selected changes',async()=>{
 const {selectedReplayStable}=await import('../scripts/ingestion/validation.mjs');const {stableId}=await import('../scripts/ingestion/pipeline.mjs');const company={provider:'adp',board:'a'},id=stableId('source:adp:a'),batches=[{company,jobs:[{id:'job'}]}],first={jobs:[{id:'job',fingerprint:'same',ingested_at:'original'}],sources:[{id,last_success_at:'same',last_error:null},{id:'other',last_success_at:'old'}]},second={jobs:[...first.jobs,{id:'unrelated-new'}],sources:[first.sources[0],{id:'other',last_success_at:'refreshed'}]};assert.equal(selectedReplayStable(first,second,batches),true);assert.equal(selectedReplayStable(first,{...second,jobs:[{...first.jobs[0],fingerprint:'changed'}]},batches),false);assert.equal(selectedReplayStable(first,{...second,sources:[]},batches),false);
});

test('Employer taxonomy combines affiliation, company sector, role and bilingual keyword search',async()=>{
 const {matchesEmployerTaxonomy,employerRoleIds}=await import('../src/lib/employer-taxonomy.mjs');
 const e={name:'Retraite Québec',aliases:[],sector:'Government & public sector',roles:'Statistics; actuarial analysis; economic research; policy evaluation; data analysis'},f={affiliation:'actuarial',sector:'Government & public sector',role:'policy',query:'quebec'};
 assert.equal(matchesEmployerTaxonomy(e,f,true),true);assert.equal(matchesEmployerTaxonomy(e,f,false),false);
 assert.equal(matchesEmployerTaxonomy(e,{...f,sector:'Insurance & reinsurance'},true),false);
 assert.equal(matchesEmployerTaxonomy(e,{...f,role:'ai'},true),false);
 assert.equal(matchesEmployerTaxonomy(e,{...f,query:'政策'},true),true);
 assert.equal(matchesEmployerTaxonomy(e,{...f,affiliation:'other'},false),true);
 assert.ok(employerRoleIds(e).includes('actuarial'));assert.ok(employerRoleIds(e).includes('statistics'));
});

test('Discover maps aliases and shared sources explicitly without guessing unmatched employers',async()=>{
 const {buildEmployerIndex,resolveCompanyTaxonomy}=await import('../src/lib/discover-taxonomy.mjs');const directory=[{id:'mercer',name:'Mercer',aliases:['Mercer Canada'],sector:'Actuarial consulting',roles:'pension'}],cohort=[{id:'mercer',actuarialEmployerEvidence:true}],registry=[{name:'Marsh group',provider:'workday',board:'mmc'}],links=[{employerId:'mercer',provider:'workday',board:'mmc'}];const index=buildEmployerIndex(directory,cohort,registry,links);
 assert.equal(resolveCompanyTaxonomy({id:'direct',name:'Mercer Canada'},index,[]).affiliation,'actuarial');const group=resolveCompanyTaxonomy({id:'g',name:'Marsh group'},index,[{company_id:'g',provider:'workday',board_key:'mmc'}]);assert.equal(group.shared,true);assert.deepEqual(group.sectors,['Actuarial consulting']);assert.equal(resolveCompanyTaxonomy({id:'x',name:'Mercer-like Software'},index,[]).matched,false);
});
test('Discover classifies actual jobs independently of employer interests and benefits boilerplate',async()=>{
 const {jobRoleIds,matchesDiscoverTaxonomy}=await import('../src/lib/discover-taxonomy.mjs');const meta={name:'Insurer',affiliation:'actuarial',sectors:['Insurance & reinsurance'],shared:false,matched:true};const job={title:'Software Engineering Intern',category:'Other',location:'Toronto',description:'Pension and health benefits are provided.'};assert.equal(jobRoleIds(job).includes('pension'),false);assert.equal(jobRoleIds(job).includes('actuarial'),false);const f={affiliation:'actuarial',sector:'Insurance & reinsurance',role:'unclassified',query:'Toronto'};assert.equal(matchesDiscoverTaxonomy(job,meta,f),true);assert.equal(matchesDiscoverTaxonomy(job,meta,{...f,role:'actuarial'}),false);assert.equal(matchesDiscoverTaxonomy(job,{...meta,sectors:[]},{...f,sector:'unmatched'}),true);assert.ok(jobRoleIds({...job,title:'Financial Analyst',category:'Finance'}).includes('finance'));assert.equal(jobRoleIds({...job,title:'Financial Analyst',category:'Finance'}).includes('investment'),false);
});

test('Workday stops on interactive verification and respects long Retry-After',async()=>{
 const {request}=await import('../scripts/ingestion/workday.mjs');
 let calls=0;
 await assert.rejects(request('https://example.org',null,async()=>{
  calls++;return new Response('Security Check',{status:429,headers:{'content-type':'text/html'}});
 }),/browser verification/);
 await assert.rejects(request('https://example.org',null,async()=>{
  calls++;return new Response('',{status:429,headers:{'retry-after':'120'}});
 }),/retry after 120/);
 assert.equal(calls,2);
});
test('Index leads require a configured employer, public Canadian posting and current term',async()=>{
 const {indexJobs,accessIssue}=await import('../scripts/ingestion/public-index.mjs');
 const c={provider:'workday',board:'demo/wd3/Campus',website:'https://example.org'};
 const row={role:'Actuarial Analyst Intern',location:'Toronto, Canada',status:'open',term:'Summer 2027',link:'https://demo.wd3.myworkdayjobs.com/Campus/job/Toronto/Analyst_R-0000195011-1',date_posted:'2026-12-10'};
 const now='2026-12-17T00:00:00Z';
 const jobs=indexJobs(c,[row,row],now);
 assert.equal(jobs.length,1);assert.equal(jobs[0].externalId,'R-0000195011');
 for(const change of [{status:'closed'},{link:row.link.replace('demo','evil')},{link:row.link.replace('Campus','Privileged')},{location:'New York'},{term:'Summer 2026'},{date_posted:'2026-01-01'}])
  assert.equal(indexJobs(c,[{...row,...change}],now).length,0);
 assert.equal(accessIssue(c,'Workday HTTP 429'),true);
 assert.equal(accessIssue(c,'Workday repeated a page'),false);
 assert.equal(accessIssue(c,'Workday HTTP 500'),false);
});
test('Employer portal parsing handles nested JSON and ignores trailing scripts',async()=>{
 const {parseSearch}=await import('../scripts/ingestion/employer-search.mjs');
 const jobs=[{title:'Analyst ] " Canada',locations:[['Toronto']]}];
 assert.deepEqual(parseSearch('window.data='+JSON.stringify({totalHits:1,data:{jobs}})+';'),{jobs,total:1});
 assert.throws(()=>parseSearch('Security Check'));
});
test('Jibe retries only transient transport failures and never masks malformed JSON',async()=>{
 const {readJibePage}=await import('../scripts/ingestion/jibe.mjs');
 const {accessIssue}=await import('../scripts/ingestion/public-index.mjs');
 let attempts=0;
 const fail=()=>{attempts++;throw new Error('fetch failed',{cause:{code:'UND_ERR_CONNECT_TIMEOUT'}})};
 const read=send=>readJibePage('https://example.org',1,send,async()=>{});
 await assert.rejects(read(fail),e=>accessIssue({provider:'jibe'},e.message));
 assert.equal(attempts,3);
 assert.deepEqual(await read(()=>attempts===3?fail():Response.json({jobs:[]})),{jobs:[]});
 await assert.rejects(read(()=>new Response('bad')),SyntaxError);
});

test('Canadian data discovery keeps 4-month summer and 8-month winter listings and validates destinations',async()=>{
 const {candidates,destination}=await import('../scripts/ingestion/data-discovery.mjs');
 const row='| **Example** | Data Analyst, Intern | Toronto, ON | Winter 2027<br><sub>8 months</sub> | Dec 6 | https://coawp.com/go/2e93ef89-5e13-49d7-b6f8-a2cfc5ed557b?from=github-tech |';
 assert.equal(candidates(row).length,1);
 assert.equal(candidates(row.replace('Winter','Summer')).length,0);
 assert.equal(candidates(row.replace('Winter','Summer').replace('8 months','4 months')).length,1);
 assert.equal(candidates(row.replace('2027','2026')).length,0);
 assert.equal(destination('https://evilmyworkdayjobs.com/job'),undefined);
 assert.equal(destination('https://x.myworkdayjobs.com/job'),'https://x.myworkdayjobs.com/job');
});
test('Known Jibe redirects are reported as access issues, unexpected HTML still fails',async()=>{
 const {readJibePage}=await import('../scripts/ingestion/jibe.mjs');
 const {accessIssue}=await import('../scripts/ingestion/public-index.mjs');
 const send=async()=>({ok:true,redirected:true,headers:new Headers({'content-type':'text/html'}),url:'https://ajg.ssogen.com/jobs/'});
 await assert.rejects(readJibePage('test',1,send),e=>accessIssue({provider:'jibe'},e.message));
 assert.equal(accessIssue({provider:'jibe'},'Unexpected token <'),false);
});

test('cloud feed enforces platform, term, freshness and destination',async()=>{
 const {parseFeed}=await import('../scripts/ingestion/cloud-index.mjs');
 const xml='<rss><item><title>Winter 2027 Data Analyst Co-op - Indeed</title><source url="https://ca.indeed.com">Indeed</source><pubDate>2026-12-15</pubDate><link>https://news.google.com/rss/articles/abc?oc=5</link></item></rss>';
 const parse=x=>parseFeed(x,'Indeed',Date.parse('2026-12-20'));
 assert.equal(parse(xml)[0].term,'Winter');
 for(const x of ['Winter','2027','news.google.com','ca.indeed.com','2026-12-15','Co-op'])assert.equal(parse(xml.replace(x,'other')).length,0);
});
