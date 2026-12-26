from playwright.sync_api import sync_playwright
import datetime, threading, http.server, functools
from pathlib import Path
root=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(root)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)
def fixture(level='high',spread=.5,count=3,minutes=1):
 t=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(minutes=minutes)).isoformat()
 return {'version':2,'snapshot_ts':t,'generated_at':t,'consensus':{'gold18_toman':30000000,'usd_toman':100000,'xau_usd':3000},'source_counts':{'gold':count,'usd':2,'xau':1},'quality':{'gold':{'level':level,'source_count':count,'spread_pct':spread}},'spread':{'gold_pct':spread},'sources':{}}
def check(label,condition):
 assert condition,label
 print('PASS',label,flush=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(headless=True,args=['--no-sandbox'])
 try:
  for name,fx,valid in [('fresh',fixture(),True),('low',fixture('low',20,2),False),('stale',fixture(minutes=25),False),('single',fixture('single_source',None,1),False)]:
   context=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
   page=context.new_page()
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   def route(r):
    u=r.request.url
    if u.startswith(base):r.continue_()
    elif 'latest.json' in u:r.fulfill(status=200,json=fx,headers={'Access-Control-Allow-Origin':'*'})
    elif 'history.json' in u:r.fulfill(status=200,json={'points':[]},headers={'Access-Control-Allow-Origin':'*'})
    else:r.fulfill(status=200,json={},headers={'Access-Control-Allow-Origin':'*'})
   context.route('**/*',route)
   page.goto(base+'/invoice.html');page.wait_for_function("document.querySelector('#refresh-quote').disabled===false")
   check('invoice '+name,(page.locator('#price').input_value()=='30000000')==valid)
   page.goto(base+'/index.html');page.wait_for_function("document.querySelector('#invoiceReference').textContent.includes('تومان')",timeout=12000)
   page.locator('#calcGold').fill('1');page.locator('#createInvoice').click();page.wait_for_url('**/invoice.html');page.wait_for_function("document.querySelector('#refresh-quote').disabled===false")
   check('dashboard handoff '+name,page.locator('#line-editors li').count()==(1 if valid else 0))
   if valid: check('fresh row labeled consensus','اجماع' in page.locator('#line-editors li').inner_text())
   else:
    check('blocked invalid handoff message','اجماع تازه' in page.locator('#hint').inner_text())
    if name=='low':
     page.locator('#price-source').select_option('manual');page.locator('#price').fill('25000000');page.locator('#grams').fill('2');page.locator('#fee').fill('20')
     page.locator('#add-line').click();check('manual row valid',page.locator('#line-editors li').count()==1 and 'قیمت دستی' in page.locator('#line-editors li').inner_text())
     page.on('dialog',lambda d:d.accept());page.locator('#prepare').click();check('preview synthetic paper',page.locator('#paper').is_visible() and page.locator('#print').is_enabled())
   check('no JS error '+name,not errors)
   context.close()
 finally:browser.close();server.shutdown()
