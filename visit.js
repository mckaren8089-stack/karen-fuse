(() => {
  'use strict';
  let sent = false;
  function record() {
    if (sent || document.visibilityState !== 'visible' || document.prerendering) return;
    sent = true;
    fetch('https://karen-fuse.boomingmagnolia1.chatgpt.site/api/pageview/fuse-github', {method:'POST', credentials:'omit', referrerPolicy:'no-referrer', keepalive:true}).catch(() => {});
  }
  document.addEventListener('visibilitychange', record);
  document.addEventListener('prerenderingchange', record);
  record();
})();
