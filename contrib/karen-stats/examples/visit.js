(() => {
  'use strict';
  const script=document.currentScript;
  if (!script || !['fuse','rooznama'].includes(script.dataset.site)) return;
  let origin;
  try{
    const url=new URL(script.dataset.endpoint);
    if(url.protocol!=='https:' || !url.hostname.endsWith('.workers.dev') || url.username || url.password || url.search || url.hash || url.pathname!=='/' || url.port) return;
    origin=url.origin;
  }catch{return}
  let sent=false;
  function record(){
    if(sent || document.visibilityState!=='visible' || document.prerendering) return;
    sent=true;
    fetch(origin+'/v1/visits/'+script.dataset.site,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
  }
  document.addEventListener('visibilitychange',record);
  document.addEventListener('prerenderingchange',record);
  record();
})();
