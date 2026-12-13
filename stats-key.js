'use strict';
const $=id=>document.getElementById(id);
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
$('generate').addEventListener('click',async()=>{
 try {
  const key=hex(crypto.getRandomValues(new Uint8Array(32)));
  $('key').value=key;
  $('hash').value=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key)));
  $('result').hidden=false;
  $('status').textContent='قبل از بستن صفحه، کلید خصوصی را در مدیر رمز خودت ذخیره کن.';
 } catch { $('status').textContent='ساخت کلید ممکن نشد.'; }
});
$('show').addEventListener('click',()=>{$('key').type=$('key').type==='password'?'text':'password'});
for (const field of ['key','hash']) $('copy-'+field).addEventListener('click',async()=>{
 try { await navigator.clipboard.writeText($(field).value); $('status').textContent='کپی شد.'; }
 catch { $('status').textContent='کپی خودکار ممکن نشد؛ از خود کادر انتخاب و کپی کن.'; }
});
window.addEventListener('pagehide',()=>{$('key').value='';$('hash').value='';$('result').hidden=true;});
