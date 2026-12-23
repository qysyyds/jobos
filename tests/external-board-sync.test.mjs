import test from 'node:test';
import assert from 'node:assert/strict';
import {boards,indexBoards,parseBoardIndex,parseWwr,collectExternalBoards,mergeExternal,syncExternalBoards} from '../scripts/ingestion/external-board-sync.mjs';
const now=Date.parse('2026-12-23T05:00:00Z'),pub='Tue, 22 Dec 2026 05:00:00 GMT';
const rss=items=>'<?xml version="1.0"?><rss version="2.0"><channel>'+items+'</channel></rss>';
const item=({title='Data Analyst Intern – Winter 2027',host='https://www.careerbeacon.com',url='https://news.google.com/rss/articles/abc?oc=5',date=pub,region='',description='' }={})=>'<item><title>'+title+'</title><link>'+url+'</link><pubDate>'+date+'</pubDate><source url="'+host+'">CareerBeacon</source><region>'+region+'</region><description>'+description+'</description></item>';
const cb=boards.find(b=>b.id==='careerbeacon');
test('directory includes 38 distinct supplied sources and only valid HTTPS URLs',()=>{
 assert.equal(boards.length,38);assert.equal(new Set(boards.map(b=>b.id)).size,38);
 assert.ok(boards.every(b=>new URL(b.url).protocol==='https:'));
 assert.equal(indexBoards.length,11);assert.equal(boards.filter(b=>b.mode==='existing').length,2);
});
test('index accepts explicit terms, suitable junior titles, correct host and Google RSS link only',()=>{
 const good=item({title:'Finance Co-op – January 2027 - CareerBeacon'});
 const bad=[item({host:'https://evil.example'}),item({url:'https://evil.example'}),item({title:'Senior Data Analyst – Winter 2027'}),item({title:'Data Analyst Intern'}),item({title:'Data Analyst Intern Winter 2026'}),item({date:'Mon, 01 Jun 2026 00:00:00 GMT'}),item({title:'Data Analyst Intern Winter 2027 – 12 months'})];
 const parsed=parseBoardIndex(rss(good+bad.join('')),cb,now);
 assert.equal(parsed.length,1);assert.equal(parsed[0].term,'Winter');assert.equal(parsed[0].kind,'index');assert.equal(parsed[0].title,'Finance Co-op – January 2027');
 assert.equal(parseBoardIndex(rss(item({title:'Business Analyst Co-op May 2027'})),cb,now)[0].term,'Summer');
 assert.throws(()=>parseBoardIndex('<html>Blocked</html>',cb,now));
});
test('direct WWR RSS requires explicit region eligibility and term; prevents third-party links',()=>{
 const title='Data Analyst Internship May 2027',url='https://weworkremotely.com/remote-jobs/example-data-intern';
 const parsed=parseWwr(rss(item({title,url,region:'Canada'})+item({title,url,region:'US only',description:'Company headquarters in Canada'})+item({title,url:'https://evil.example/remote-jobs/test',region:'Worldwide'})+item({title:'Data Analyst',url,region:'Canada'})),now);
 assert.equal(parsed.length,1);assert.equal(parsed[0].location,'Canada');assert.equal(parsed[0].kind,'rss');assert.equal(parsed[0].source,'We Work Remotely');
});
test('source checks distinguish blocked, zero matches, partial and successful reads',async()=>{
 const output=await collectExternalBoards({now,log:()=>{},fetcher:async url=>{
  if(url.includes('weworkremotely'))throw Error('blocked');
  if(url.includes('careerbeacon')&&url.includes('January'))throw Error('timeout');
  return {ok:true,text:async()=>rss(url.includes('careerbeacon')?item():'')};
 }});
 assert.equal(Object.keys(output).length,12);assert.equal(output.wwr.status,'blocked');assert.equal(output.careerbeacon.status,'partial');assert.equal(output.careerbeacon.matches,1);assert.equal(output.communitech.status,'searched');assert.equal(output.communitech.matches,0);
});
test('replay is stable, blocked refresh preserves unexpired rows, expired rows disappear',()=>{
 const row=parseBoardIndex(rss(item()),cb,now)[0];
 const first=mergeExternal({}, {careerbeacon:{time:now,status:'searched',matches:1,rows:[row]}},now);
 const replay=mergeExternal(first,{careerbeacon:{time:now,status:'searched',matches:1,rows:[row]}},now);
 assert.deepEqual(replay,first);
 assert.deepEqual(mergeExternal(first,{careerbeacon:{time:now+1,status:'blocked',matches:0,rows:[]}},now+1).rows,[row]);
 assert.deepEqual(mergeExternal(first,{},row.until+1).rows,[]);
});
test('storage readback and replay retain existing unrelated records',async()=>{
 const row=parseBoardIndex(rss(item()),cb,now)[0],data=new Map([['other',{sentinel:true}]]);
 const db={auth:{admin:{listUsers:async()=>({data:{users:[{id:'owner'}]}})}},from(name){assert.equal(name,'saved_searches');return {
 select(){return {eq(){return this},maybeSingle(){return {throwOnError:async()=>({data:{filters:data.get('jobos:external:boards:v1')}})}}}},
 upsert(v){assert.equal(v.user_id,'owner');return {throwOnError:async()=>{data.set(v.name,v.filters);return {}}}}
 }}};
 const collect=async()=>({careerbeacon:{time:now,status:'searched',matches:1,rows:[row]}});
 const a=await syncExternalBoards(db,{collect,now}),b=await syncExternalBoards(db,{collect,now});
 assert.deepEqual(a,b);assert.deepEqual(data.get('other'),{sentinel:true});assert.equal(b.rows.length,1);
});
