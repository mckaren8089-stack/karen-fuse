import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createHash} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
import worker from '../src/worker.mjs';
const github='https://mckaren8089-stack.github.io';
const key='a'.repeat(64);
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('migrations/0001_counts.sql','utf8'));
const env={OWNER_KEY_SHA256:createHash('sha256').update(key).digest('hex'),COUNTS:{prepare(sql){const s=db.prepare(sql);return{bind(...v){const p=Object.fromEntries(v.map((x,i)=>[String(i+1),x]));return{run:async()=>s.run(p),all:async()=>({results:s.all(p)})}}}}}};
const call=(path,{method='POST',origin=github,key,body}={},options=env)=>worker.fetch(new Request('https://karen-stats.example.workers.dev'+path,{method,body,headers:{Origin:origin,...(key?{Authorization:'Bearer '+key}:{})}}),options);
test('only registered sites can report bodyless visits; no cookies or user data',async()=>{
 for(const app of ['fuse','fuse','rooznama']){
  const response=await call('/v1/visits/'+app);
  assert.equal(response.status,204);assert.equal(response.headers.get('access-control-allow-origin'),github);assert.equal(response.headers.get('set-cookie'),null);
 }
 assert.equal((await call('/v1/visits/fuse',{origin:'https://else.example'})).status,403);
 assert.equal((await call('/v1/visits/fuse',{body:'private invoice'})).status,400);
 assert.equal((await call('/v1/visits/fuse?person=1')).status,400);
 assert.equal((await call('/v1/visits/other')).status,404);
 assert.deepEqual(Object.keys(db.prepare('SELECT * FROM daily_counts LIMIT 1').get()),['site','day','total']);
});
test('public, wrong-key, mismatched origin and missing secret analytics are rejected',async()=>{
 for(const options of [{},{key:'b'.repeat(64)},{key,origin:'https://else.example'}]) assert.equal((await call('/v1/stats',options)).status,403);
 assert.equal((await call('/v1/stats',{key},{COUNTS:env.COUNTS})).status,403);
 assert.equal((await call('/v1/stats',{key,method:'GET'})).status,405);
});
test('owner reads a separate count for each site over 30 days',async()=>{
 const preflight=await call('/v1/stats',{method:'OPTIONS'});
 assert.equal(preflight.status,204);assert.match(preflight.headers.get('access-control-allow-headers'),/authorization/);
 const response=await call('/v1/stats',{key});
 assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
 const json=await response.json();assert.equal(json.days.length,30);
 const raw=db.prepare('SELECT sum(total) AS total FROM daily_counts').get().total;
 assert.equal(json.days[0].fuse,2);assert.equal(json.days[0].rooznama,1);assert.equal(raw,3);
});
test('no ChatGPT dependency or fake statistics in static entry',()=>{
 const web=readFileSync('entry/stats.html','utf8')+readFileSync('entry/stats.js','utf8')+readFileSync('examples/visit.js','utf8');
 assert.doesNotMatch(web,/chatgpt|localStorage|sessionStorage/i);
 assert.match(web,/name="robots" content="noindex,nofollow"/);
 assert.match(web,/id="cards" hidden/);
});
