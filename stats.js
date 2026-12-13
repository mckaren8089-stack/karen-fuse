(() => {
'use strict';
const BASE='https://karen-fuse.boomingmagnolia1.chatgpt.site';
const KEY='karen-fuse:visit-panel:handoff-v1';
const $=id=>document.getElementById(id);
const num=new Intl.NumberFormat('fa-IR');
const dateFormat=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'short',day:'numeric'});
const labelDate=day=>dateFormat.format(new Date(day+'T12:00:00Z'));
const encode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=+$/,'').replace(/\+/g,'-').replace(/\//g,'_');
let session=null, timer;
function closePanel(message){
  clearTimeout(timer);
  session=null;
  $('signin').hidden=false;
  $('refresh').hidden=true;
  $('signout').hidden=true;
  $('cards').hidden=true;
  $('detail').hidden=true;
  $('daily').replaceChildren();
  for(const id of ['fuse','rooznama','fuseGithub','rooznamaGithub']) for(const range of ['today','week','month']) $(id+'-'+range).textContent='—';
  $('status').textContent=message;
}
async function load(){
  const active=session;
  if(!active) return;
  $('refresh').disabled=true;
  $('status').textContent='در حال دریافت آمار…';
  try{
    const res=await fetch(BASE+'/api/github/visits',{
      method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      headers:{Authorization:'Bearer '+active.token,'X-Visit-Proof':active.verifier}
    });
    if(session!==active) return;
    if(res.status===403) return closePanel('نشست آمار پایان یافته؛ دوباره وارد شو.');
    if(!res.ok) throw Error('report unavailable');
    const {today,days,streams}=await res.json();
    if(session!==active) return;
    const rows=days.map(d=>{
      const row=document.createElement('tr');
      for(const value of [labelDate(d.date),num.format(d.fuse+d.fuseGithub),num.format(d.rooznama+d.rooznamaGithub)]){
        const td=document.createElement('td'); td.textContent=value; row.append(td);
      }
      return row;
    });
    $('daily').replaceChildren(...rows);
    for(const id of ['fuse','rooznama','fuseGithub','rooznamaGithub']) for(const [range,count] of [['today',1],['week',7],['month',30]]) {
      $(id+'-'+range).textContent=streams[id]?num.format(days.slice(0,count).reduce((sum,d)=>sum+d[id],0)):'هنوز فعال نیست';
    }
    $('cards').hidden=false;$('detail').hidden=false;
    $('status').textContent='تا '+labelDate(today)+'، به وقت تهران';
  }catch{
    if(session===active) $('status').textContent='خواندن آمار ممکن نشد. دوباره تلاش کن.';
  } finally { $('refresh').disabled=false; }
}
$('signin').addEventListener('click',async()=>{
  $('signin').disabled=true;
  try{
    const verifier=encode(crypto.getRandomValues(new Uint8Array(32)));
    const proof=encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
    sessionStorage.setItem(KEY,JSON.stringify({verifier,created:Date.now()}));
    location.assign(BASE+'/admin/github?proof='+encodeURIComponent(proof));
  }catch{
    $('status').textContent='ورود شروع نشد. دسترسی مرورگر به فضای موقت را بررسی کن.';
    $('signin').disabled=false;
  }
});
$('refresh').addEventListener('click',load);
$('signout').addEventListener('click',()=>closePanel('نشست آمار بسته شد. ورود اصلی ChatGPT تغییر نکرد.'));
window.addEventListener('pagehide',()=>closePanel('برای دیدن آمار دوباره وارد شو.'));
const token=new URLSearchParams(location.hash.slice(1)).get('session');
if(token){
  history.replaceState(null,'',location.pathname);
  let pending;
  try{pending=JSON.parse(sessionStorage.getItem(KEY));sessionStorage.removeItem(KEY)}catch{}
  if(/^[A-Za-z0-9_-]{10,260}\.[A-Za-z0-9_-]{43}$/.test(token) && pending && /^[A-Za-z0-9_-]{43}$/.test(pending.verifier) &&
     Number.isFinite(pending.created) && Date.now()-pending.created<900000){
    session={token,verifier:pending.verifier};
    $('signin').hidden=true;$('refresh').hidden=false;$('signout').hidden=false;
    timer=setTimeout(()=>closePanel('نشست آمار پایان یافته؛ دوباره وارد شو.'),900000);
    load();
  } else closePanel('این نشست قابل استفاده نیست. از همین صفحه دوباره وارد شو.');
}
})();
