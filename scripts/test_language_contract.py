"""Static coverage of the authored public dashboard and invoice strings."""
from html.parser import HTMLParser
from pathlib import Path
import json,re
root=Path(__file__).resolve().parents[1]
language=(root/'language.js').read_text('utf-8')
mapping=json.loads(language.split('const translations = ',1)[1].split(';\n  let language',1)[0])
class Coverage(HTMLParser):
 def __init__(self):
  super().__init__();self.missing=[];self.count=0
 def check(self,s):
  if re.search('[\u0600-\u06ff]',s):
   self.count+=1
   if s not in mapping:self.missing.append(s)
 def handle_data(self,data):self.check(data.strip())
 def handle_starttag(self,tag,attrs):
  for key,value in attrs:
   if value and key in ('aria-label','placeholder','title','content'):self.check(value)
for filename,app in [('index.html','app.js'),('invoice.html','invoice.js')]:
 text=(root/filename).read_text('utf-8')
 assert 'lang="fa" dir="rtl"' in text
 assert text.count('data-language-toggle')==1
 assert text.index('language.js?v=1')<text.index(app)
 c=Coverage();c.feed(text);assert not c.missing,(filename,c.missing)
 print(filename,c.count,'authored Persian text/attribute entries mapped')
for filename in ('app.js','invoice.js','notice-client.mjs'):
 text=(root/filename).read_text('utf-8')
 used=re.findall(r"\bt\('([^'\n]*[\u0600-\u06ff][^'\n]*)'\)",text)
 assert set(used)<=mapping.keys(),(filename,set(used)-mapping.keys())
 print(filename,len(used),'runtime translation references mapped')
sw=(root/'sw.js').read_text('utf-8')
assert './language.js?v=1' in sw and 'language\\.js' in sw
assert 'new Intl.NumberFormat' in language and 'new Intl.DateTimeFormat' in language
assert 'localStorage.setItem(KEY,language)' in language and 'karen-fuse.language.v1' in language
assert 'fetch(' not in language and 'sendBeacon(' not in language and 'sessionStorage' not in language
assert "let language='fa'" in language
assert "window.dispatchEvent(new Event('karen-fuse-language-change'))" in language
print('language contract: PASS')
