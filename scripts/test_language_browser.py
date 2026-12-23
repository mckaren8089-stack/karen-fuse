"""Private replay test, no live provider, owner-data or analytics writes."""
import http.server, pathlib, tempfile, threading, re, os, subprocess
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
tmp=tempfile.TemporaryDirectory()
p=pathlib.Path(tmp.name)
(p/'karen-fuse').symlink_to(root,target_is_directory=True)
class Silent(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Silent(*a,directory=p,**k))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/karen-fuse/'
outputs=pathlib.Path(os.getenv('FUSE_TEST_OUTPUT',tmp.name))
with sync_playwright() as playwright:
 browser=playwright.chromium.launch(executable_path=os.getenv('FUSE_TEST_CHROMIUM'),headless=True,args=['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
 for kind in ['desktop','mobile']:
  opts={'viewport':{'width':1360,'height':900}} if kind=='desktop' else playwright.devices['Pixel 7']
  ctx=browser.new_context(**opts,locale='en-US')
  calls=[]
  def route(r):
   u=r.request.url
   if u.startswith('http://127.0.0.1:'): return r.continue_()
   calls.append((r.request.method,u))
   headers={'Access-Control-Allow-Origin':'*'}
   if 'raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data/' in u:
    file=root/'data'/u.split('?')[0].rsplit('/',1)[-1]
    if file.is_file(): return r.fulfill(path=file,content_type='application/json',headers=headers)
   if '/v1/visits/fuse' in u: return r.fulfill(status=204,headers=headers)
   if '/v1/karen-fuse' in u: return r.fulfill(json={'schema':1,'app':'karen-fuse','message':'پیام نمونه'},headers=headers)
   return r.abort()
  ctx.route('**/*',route)
  page=ctx.new_page();errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(base,wait_until='domcontentloaded')
  page.wait_for_function("document.querySelector('#invoiceReference').textContent !== '—'")
  page.wait_for_function("navigator.serviceWorker.controller!=null")
  expect(page.locator('#appNotice')).to_have_text('راوی: پیام نمونه')
  expect(page.locator('html')).to_have_attribute('lang','fa')
  expect(page.locator('html')).to_have_attribute('dir','rtl')
  assert page.evaluate("localStorage.getItem('karen-fuse.language.v1')") is None
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  page.locator('#calcGold').fill('۲')
  fa_final=page.locator('#invoiceFinal').inner_text()
  page.locator('[data-language-toggle]').click()
  expect(page.locator('html')).to_have_attribute('lang','en')
  expect(page.locator('html')).to_have_attribute('dir','ltr')
  expect(page.locator('#goldPrice')).to_have_text(re.compile(r'^[\d,]+$'))
  expect(page.locator('#appNotice')).to_have_text('Notice: پیام نمونه')
  expect(page.locator('#netStatus')).to_have_text('Online')
  expect(page.locator('#calcGold')).to_have_value('2')
  expect(page.locator('#calcBuy')).to_have_text('Buy')
  expect(page.locator('#invoiceDirection')).to_have_text('Buy')
  expect(page.locator('#sourceFooter')).to_contain_text('Gold:')
  expect(page.locator('#chartTitle')).to_have_text('18K gold')
  assert page.locator('#invoiceFinal').inner_text().translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٬','0123456789,')).split(' ')[0] == fa_final.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٬','0123456789,')).split(' ')[0]
  assert page.evaluate("localStorage.getItem('karen-fuse.language.v1')")=='en'
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  page.locator('[data-asset=usd]').click()
  expect(page.locator('#chartTitle')).to_have_text('Open-market USD')
  page.locator('[data-language-toggle]').click()
  expect(page.locator('#chartTitle')).to_have_text('دلار آزاد')
  page.locator('[data-language-toggle]').click()
  expect(page.locator('#chartTitle')).to_have_text('Open-market USD')
  assert len([x for x in calls if '/v1/visits/fuse' in x[1]])==1,calls
  page.screenshot(path=str(outputs/f'{kind}-dashboard-en.png'),full_page=True)
  page.locator('#createInvoice').click()
  expect(page.locator('html')).to_have_attribute('dir','ltr')
  expect(page.locator('h1')).to_have_text('Gold invoice')
  expect(page.locator('#line-editors li')).to_have_count(1)
  expect(page.locator('#line-editors li')).to_contain_text('18K gold')
  assert page.evaluate("sessionStorage.getItem('karen-fuse-invoice-handoff-v1')") is None
  page.locator('#price-source').select_option('manual')
  page.locator('#recipient').fill('Test recipient')
  page.locator('#item').fill('قلم نمونه')
  page.locator('#grams').fill('2')
  page.locator('#price').fill('30,000,000')
  page.locator('#fee').fill('0.5')
  page.locator('[data-language-toggle]').click()
  expect(page.locator('#item')).to_have_value('قلم نمونه')
  expect(page.locator('#recipient')).to_have_value('Test recipient')
  expect(page.locator('#prepare')).to_be_disabled()
  page.locator('[data-language-toggle]').click()
  page.locator('#add-line').click()
  expect(page.locator('#line-editors li')).to_have_count(2)
  expect(page.locator('#line-editors li').nth(1)).to_contain_text('قلم نمونه')
  prompts=[]
  page.on('dialog',lambda d:(prompts.append(d.message),d.accept()))
  page.locator('#prepare').click()
  expect(page.locator('#paper-title')).to_have_text('Gold purchase invoice')
  assert prompts==['Issue the invoice?']
  page.locator('[data-language-toggle]').click()
  expect(page.locator('#paper-title')).to_have_text('فاکتور خرید طلا')
  expect(page.locator('#paper')).to_be_visible()
  page.locator('[data-language-toggle]').click()
  expect(page.locator('#paper-title')).to_have_text('Gold purchase invoice')
  assert prompts==['Issue the invoice?']
  expect(page.locator('#totals')).to_contain_text('Amount payable')
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  page.screenshot(path=str(outputs/f'{kind}-invoice-en.png'),full_page=True)
  sent_before=len(calls)
  pdf=outputs/f'{kind}-invoice-en.pdf'
  page.pdf(path=str(pdf),prefer_css_page_size=True)
  assert 'Gold purchase invoice' in subprocess.check_output(['pdftotext',pdf,'-'],text=True)
  assert len(calls)==sent_before, calls
  page.reload(wait_until='domcontentloaded')
  expect(page.locator('html')).to_have_attribute('lang','en')
  expect(page.locator('#recipient')).to_have_value('')
  expect(page.locator('#line-editors li')).to_have_count(0)
  ctx.set_offline(True)
  page.goto(base+'invoice.html?offline=1',wait_until='domcontentloaded')
  expect(page.locator('html')).to_have_attribute('lang','en')
  page.locator('[data-language-toggle]').click()
  expect(page.locator('html')).to_have_attribute('lang','fa')
  expect(page.locator('h1')).to_have_text('صدور فاکتور طلا')
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  assert not errors,errors
  print(kind,'PASS: RTL default, EN/FA switch, chart/calculator persistence, one visit, notice, draft preservation, issued PDF, only public quote read and no form transmission, reload privacy, offline switch')
  ctx.close()
 browser.close()
