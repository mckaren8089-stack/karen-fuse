import {publishedText,watchPublished} from './owner-public.mjs';
const target=document.getElementById('appNotice');
if(target){
 let text='';
 function render(){
  target.textContent=text?(window.KarenLanguage?.t('راوی: ')||'راوی: ')+text:'';
  target.hidden=!text;
 }
 watchPublished('karen-fuse',value=>{text=publishedText(value,'karen-fuse');render();});
 window.addEventListener('karen-fuse-language-change',render);
}
