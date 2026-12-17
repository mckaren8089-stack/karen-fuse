const ENDPOINT='https://app-public-settings.mckaren8089.workers.dev/v1/';
export function tehranDay(date=new Date()){
 return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function publishedText(value,app,date=new Date()){
 if(!['rooznama','karen-fuse'].includes(app)||value?.schema!==1||value.app!==app||typeof value.message!=='string'||value.message.length>280)return '';
 if(app==='rooznama'&&value.day!==tehranDay(date))return '';
 return value.message.trim();
}
export async function fetchPublished(app,request=fetch){
 if(!['rooznama','karen-fuse'].includes(app))return null;
 const control=new AbortController();
 const timer=setTimeout(()=>control.abort(),3200);
 try {
  const r=await request(ENDPOINT+app,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:control.signal});
  if(!r.ok)return null;
  const value=await r.json();
  return value?.schema===1&&value.app===app?value:null;
 }catch{return null}
 finally{clearTimeout(timer)}
}
export function watchPublished(app,onValue){
 let last=0,busy=false;
 async function refresh(){
  if(document.hidden||busy||Date.now()-last<60000)return;
  last=Date.now();busy=true;
  try{onValue(await fetchPublished(app))}finally{busy=false}
 }
 void refresh();
 addEventListener('focus',refresh);
 document.addEventListener('visibilitychange',refresh);
 addEventListener('online',()=>{last=0;void refresh()});
 setInterval(refresh,300000);
}
