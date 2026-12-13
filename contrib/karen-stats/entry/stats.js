(() => {
'use strict';
const script=document.currentScript;
const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat('fa-IR');
const df=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{timeZone:'Asia/Tehran',year:'numeric',month:'short',day:'numeric'});
const label=d=>df.format(new Date(d+'T12:00:00Z'));
let session=null;
let origin;
try{
 const u=new URL(script.dataset.endpoint);
 if(u.protocol!=='https:' || !u.hostname.endsWith('.workers.dev') || u.hash || u.search || u.username || u.password || u.pathname!=='/' || u.port) throw Error();
 origin=u.origin;
}catch{
 $('status').textContent='سرویس مستقل هنوز به این صفحه متصل نشده است.';
 $('signin').hidden=true;
 return;
}
function closePanel(msg){
 session=null;$('owner-key').value='';$('signin').hidden=false;$('refresh').hidden=true;$('signout').hidden=true;
 $('cards').hidden=true;$('detail').hidden=true;$('daily').replaceChildren();
 for(const app of ['fuse','rooznama'])for(const period of ['today','week','month'])$(app+'-'+period).textContent='—';
 $('status').textContent=msg;
}
async function show(){
 const active=session;if(!active)return;
 $('status').textContent='در حال دریافت آمار…';$('refresh').disabled=true;
 try{
  const res=await fetch(origin+'/v1/stats',{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{Authorization:'Bearer '+active.key}});
  if(session!==active)return;
  if(res.status===403)return closePanel('کلید خصوصی پذیرفته نشد.');
  if(!res.ok)throw Error();
  const {today,days}=await res.json();if(session!==active)return;
  const rows=days.map(d=>{
   const row=document.createElement('tr');
   for(const value of [label(d.date),fmt.format(d.fuse),fmt.format(d.rooznama)]) {
    const td=document.createElement('td');td.textContent=value;row.append(td);
   }
   return row;
  });
  $('daily').replaceChildren(...rows);
  for(const app of ['fuse','rooznama'])for(const [period,n] of [['today',1],['week',7],['month',30]])$(app+'-'+period).textContent=fmt.format(days.slice(0,n).reduce((a,d)=>a+d[app],0));
  $('signin').hidden=true;$('cards').hidden=false;$('detail').hidden=false;$('refresh').hidden=false;$('signout').hidden=false;
  $('status').textContent='تا '+label(today)+'، به وقت تهران';
 }catch{if(session===active)$('status').textContent='خواندن آمار ممکن نشد. دوباره تلاش کن.'}
 finally{$('refresh').disabled=false}
}
$('signin').addEventListener('submit',event=>{
 event.preventDefault();
 const key=$('owner-key').value.trim();
 if(!/^[a-f0-9]{64}$/.test(key)){$('status').textContent='قالب کلید معتبر نیست.';return}
 $('owner-key').value='';session={key};show();
});
$('refresh').addEventListener('click',show);
$('signout').addEventListener('click',()=>closePanel('پنل بسته شد.'));
window.addEventListener('pagehide',()=>closePanel('برای دیدن آمار دوباره کلید رو وارد کن.'));
})();
