const GITHUB='https://mckaren8089-stack.github.io';
const SOURCES=new Map([['fuse',GITHUB],['rooznama',GITHUB]]);
const ENCODER=new TextEncoder();
const DATE=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'});
const privacy={'Cache-Control':'no-store, private','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
function date(date){const x=Object.fromEntries(DATE.formatToParts(date).map(x=>[x.type,x.value]));return x.year+'-'+x.month+'-'+x.day}
function empty(status, headers={}){return new Response(null,{status,headers:{...privacy,...headers}})}
function cors(origin){return {'Access-Control-Allow-Origin':origin,Vary:'Origin'}}
async function canRead(req,env){
  const digest=env.OWNER_KEY_SHA256;
  const value=req.headers.get('Authorization')?.slice(7);
  if(!/^[a-f0-9]{64}$/.test(digest||'') || !req.headers.get('Authorization')?.startsWith('Bearer ') || !/^[a-f0-9]{64}$/.test(value||'')) return false;
  const actual=new Uint8Array(await crypto.subtle.digest('SHA-256',ENCODER.encode(value)));
  const wanted=Uint8Array.from(digest.match(/../g),x=>parseInt(x,16));
  let diff=0;
  for(let i=0;i<wanted.length;i++) diff|=actual[i]^wanted[i];
  return diff===0;
}
async function isEmpty(req){
  if(Number(req.headers.get('Content-Length')||0)>0) return false;
  if(!req.body) return true;
  const stream=req.body.getReader();
  try{
    const first=await stream.read();
    if(!first.done) {await stream.cancel();return false}
    return true;
  }catch{return false}
  finally{stream.releaseLock()}
}
export default { async fetch(req,env){
  const {pathname,search}=new URL(req.url);
  const origin=req.headers.get('Origin');
  if(search) return empty(400);
  if(pathname==='/healthz' && req.method==='GET') return empty(204);
  const site=pathname.match(/^\/v1\/visits\/([a-z]+)$/)?.[1];
  if(site){
    const source=SOURCES.get(site);
    if(!source) return empty(404);
    if(origin!==source) return empty(403);
    const headers=cors(source);
    if(req.method!=='POST') return empty(405,{...headers,Allow:'POST'});
    if(!await isEmpty(req)) return empty(400,headers);
    try{
      await env.COUNTS.prepare('INSERT INTO daily_counts(site,day,total) VALUES (?1,?2,1) ON CONFLICT(site,day) DO UPDATE SET total=total+1').bind(site,date(new Date())).run();
      return empty(204,headers);
    }catch{return empty(503,headers)}
  }
  if(pathname==='/v1/stats'){
    if(origin!==GITHUB) return empty(403);
    const headers=cors(GITHUB);
    if(req.method==='OPTIONS')return empty(204,{...headers,'Access-Control-Allow-Headers':'authorization','Access-Control-Allow-Methods':'POST','Access-Control-Max-Age':'300'});
    if(req.method!=='POST')return empty(405,{...headers,Allow:'POST, OPTIONS'});
    if(!await canRead(req,env))return empty(403,headers);
    if(!await isEmpty(req))return empty(400,headers);
    const today=date(new Date());
    const tehranDay=Date.parse(today+'T00:00:00Z');
    const days=Array.from({length:30},(_,i)=>({date:new Date(tehranDay-i*86400000).toISOString().slice(0,10),fuse:0,rooznama:0}));
    const dayMap=new Map(days.map(d=>[d.date,d]));
    try{
      const {results}=await env.COUNTS.prepare('SELECT site,day,total FROM daily_counts WHERE day BETWEEN ?1 AND ?2').bind(days.at(-1).date,today).all();
      for(const r of results){const row=dayMap.get(r.day);if(row&&SOURCES.has(r.site)) row[r.site]=r.total}
      return Response.json({today,days},{headers:{...privacy,...headers}});
    }catch{return empty(503,headers)}
  }
  return empty(404);
}};
