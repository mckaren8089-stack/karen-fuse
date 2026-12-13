import {test} from 'node:test';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const root='https://mckaren8089-stack.github.io/karen-fuse/';
const url=new URL(root);
function create(fetch){
 const events={};let cached=[];
 const cache={match:async value=>{const k=typeof value==='string'?value:value.url;cached.push(k);return k==='./index.html'?new Response('FUSE HOME'):k==='./invoice.html'?new Response('INVOICE'):undefined},put:async()=>{}};
 runInNewContext(readFileSync('sw.js','utf8'),{
  URL, location:url, fetch, Response, self:{registration:{scope:root},addEventListener(k,fn){events[k]=fn}},
  caches:{open:async()=>cache}
 });
 return {cached,request(path,mode='navigate'){let result;events.fetch({request:{url:new URL(path,root).href,mode,method:'GET'},respondWith(p){result=p}});return result}};
}
test('old and new stats entry scripts are never intercepted by the main app cache',()=>{
 const sw=create(async()=>{throw Error('offline')});
 for(const p of ['stats.html','stats.html?fresh=1','stats.js','stats-cloudflare-v2.js','stats.webmanifest','stats-key.html','stats-key.js','stats-192.svg']) assert.equal(sw.request(p),undefined,p);
 assert.equal(sw.cached.length,0);
});
test('offline fallback is reserved for the Fuse and invoice paths, not unknown pages',async()=>{
 const sw=create(async()=>{throw Error('offline')});
 assert.equal(await (await sw.request('./')).text(),'FUSE HOME');
 assert.equal(await (await sw.request('index.html')).text(),'FUSE HOME');
 assert.equal(await (await sw.request('invoice.html')).text(),'INVOICE');
 assert.equal((await sw.request('unknown.html')).type,'error');
});
test('current dashboard references a new script name and the independent server only',()=>{
 const html=readFileSync('stats.html','utf8');
 assert.match(html,/src="\.\/stats-cloudflare-v2\.js"/);
 assert.match(html,/karen-stats\.mckaren8089\.workers\.dev/);
 assert.doesNotMatch(html,/src="\.\/stats\.js"|signin-with-chatgpt/i);
 assert.ok(existsSync('stats-cloudflare-v2.js'));
});
