import {publishedText,watchPublished} from './owner-public.mjs';
const target=document.getElementById('appNotice');
if(target)watchPublished('karen-fuse',value=>{
 const text=publishedText(value,'karen-fuse');
 target.textContent=text?'اطلاعیهٔ کارن‌فیوز: '+text:'';
 target.hidden=!text;
});
