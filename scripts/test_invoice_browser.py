import atexit, http.server, os, pathlib, re, subprocess, tempfile, threading, json, datetime
from playwright.sync_api import sync_playwright, expect
tmp = tempfile.TemporaryDirectory(prefix='fuse-invoice-e2e-')
atexit.register(tmp.cleanup)
root = pathlib.Path(tmp.name)
(root/'karen-fuse').symlink_to(pathlib.Path(__file__).resolve().parents[1], target_is_directory=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**k:Handler(*a,directory=root,**k))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/karen-fuse/'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('FUSE_TEST_CHROMIUM'),headless=True)
 for device in ('desktop','mobile'):
  opts={'viewport':{'width':1360,'height':900}} if device=='desktop' else p.devices['Pixel 7']
  cx=browser.new_context(**opts)
  # Replay committed snapshots locally instead of hitting live data during invoice QA.
  data = pathlib.Path(__file__).resolve().parents[1] / 'data'
  quote_state=['fresh']
  def replay(route):
   file = data / route.request.url.split('?')[0].rsplit('/', 1)[-1]
   if file.name=='latest.json':
    snapshot=json.loads(file.read_text('utf-8'))
    snapshot['consensus']['gold18_toman']=30_000_000
    snapshot['source_counts']['gold']=3
    snapshot['snapshot_ts']=(datetime.datetime.now(datetime.timezone.utc)-datetime.timedelta(minutes=20 if quote_state[0]=='stale' else 0)).isoformat()
    route.fulfill(json=snapshot,headers={'Access-Control-Allow-Origin':'*'},status=503 if quote_state[0]=='fail' else 200)
   elif file.is_file():
    route.fulfill(path=file, content_type='application/json', headers={'Access-Control-Allow-Origin': '*'})
   else:
    route.abort()
  cx.route('https://raw.githubusercontent.com/**/data/**', replay)
  page=cx.new_page()
  errors=[]
  page.on('pageerror', lambda e: errors.append(str(e)))
  # Direct invoice entry point must not require copying a dashboard quote.
  page.goto(base+'invoice.html',wait_until='domcontentloaded')
  expect(page.locator('#price')).to_have_value('30000000')
  assert page.locator('#price').evaluate('(el)=>el.readOnly')
  page.locator('#grams').fill('۱')
  expect(page.locator('#budget')).to_have_value('30150000')
  page.locator('#fee').fill('۲۰')
  expect(page.locator('#budget')).to_have_value('36000000')
  page.locator('#fee').fill('۰٫۵')
  page.locator('#calc-mode').select_option('budget')
  page.locator('#budget').fill('۳۰٬۰۰۰٬۰۰۰')
  expect(page.locator('#grams')).to_have_value('0.995024')
  expect(page.locator('#line-calc')).to_contain_text('۲۹٬۹۹۹٬۹۷۴')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  quote_state[0]='stale'
  page.locator('#refresh-quote').click()
  expect(page.locator('#price')).to_have_value('')
  expect(page.locator('#add-line')).to_be_disabled()
  page.locator('#price-source').select_option('manual')
  page.locator('#price').fill('۲۵٬۰۰۰٬۰۰۰')
  expect(page.locator('#add-line')).to_be_enabled()
  quote_state[0]='fresh'
  page.goto(base,wait_until='domcontentloaded')
  expect(page.get_by_role('link',name='ایجاد فاکتور')).to_be_visible()
  assert page.locator('.calculator-panel #createInvoice').count() == 1
  expect(page.locator('#calcToman')).to_be_visible()
  page.wait_for_function('Boolean(navigator.serviceWorker.controller)',timeout=20000)
  page.wait_for_function("document.querySelector('#invoiceReference').textContent !== '—'")
  page.locator('#calcGold').fill('۲')
  page.get_by_role('link',name='ایجاد فاکتور').click()
  expect(page.locator('#line-editors li')).to_have_count(1)
  expect(page.locator('#paper')).to_be_hidden()
  assert page.evaluate("sessionStorage.getItem('karen-fuse-invoice-handoff-v1')") is None
  prompts=[]
  allow=[False]
  def confirm(dialog):
   prompts.append((dialog.type, dialog.message))
   (dialog.accept if allow[0] else dialog.dismiss)()
  page.on('dialog', confirm)
  page.locator('#prepare').click()
  expect(page.locator('#paper')).to_be_hidden()
  expect(page.locator('#line-editors li')).to_have_count(1)
  assert prompts == [('confirm', 'آیا فاکتور صادر شود؟')]
  allow[0]=True
  page.locator('#prepare').click()
  expect(page.locator('#paper')).to_be_visible()
  expect(page.locator('#paper-rows tr td').nth(2)).to_have_text('۲')
  assert prompts == [('confirm', 'آیا فاکتور صادر شود؟')] * 2
  page.evaluate('() => { window.__printed = 0; window.print = () => { window.__printed++; }; }')
  page.locator('#print-from-paper').click()
  assert page.evaluate('() => window.__printed') == 1 and len(prompts) == 2, (page.evaluate('() => window.__printed'), prompts)
  page.remove_listener('dialog', confirm)
  page.reload(wait_until='domcontentloaded')
  page.on('dialog', lambda dialog: dialog.accept())
  expect(page.get_by_role('heading',name='صدور فاکتور طلا')).to_be_visible()
  assert page.url.endswith('/karen-fuse/invoice.html')
  page.locator('#price-source').select_option('manual')
  sent=[]
  page.on('request',lambda req: sent.append((req.method,req.url)))
  expect(page.locator('#prepare')).to_be_disabled()
  for id,val in [('reference','K-42'),('issuer','فروشنده تست'),('recipient','خریدار تست'),('notes','آزمایش چاپ واقعی'),('item','شمش نمونه'),('grams','۲'),('price','۳۰٬۰۰۰٬۰۰۰'),('fee','۰٫۵')]:
   page.locator('#'+id).fill(val)
  page.locator('#add-line').click()
  page.locator('#prepare').click()
  expect(page.locator('#paper-title')).to_have_text('فاکتور خرید طلا')
  expect(page.locator('#totals')).to_contain_text('۶۰٬۳۰۰٬۰۰۰')
  expect(page.locator('#paper-rows tr')).to_have_count(1)
  page.evaluate('() => { window.__printCount=0; window.print=()=>{window.__printCount++}; }')
  page.locator('#print-from-paper').click()
  assert page.evaluate('() => window.__printCount') == 1
  pdf=root/f'invoice-{device}.pdf'
  page.pdf(path=str(pdf),prefer_css_page_size=True,print_background=False)
  info=subprocess.check_output(['pdfinfo',pdf],text=True)
  assert re.search(r'Pages:\s+1\b',info),info
  extract=subprocess.check_output(['pdftotext','-raw',pdf,'-'],text=True)
  assert 'K-42' in extract and ('۶۰٬۳۰۰٬۰۰۰' in extract or '۰۰۰٬۰۰۳٬۰۶' in extract), repr(extract)
  assert '۳۰٬۰۰۰٬۰۰۰' in extract or '۰۰۰٬۰۰۰٬۰۳' in extract
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#grams').fill('۱')
  expect(page.locator('#paper')).to_be_hidden()
  expect(page.locator('#print')).to_be_disabled()
  expect(page.locator('#prepare')).to_be_disabled()
  expect(page.locator('#hint')).to_contain_text('قلم فعلی')
  page.get_by_role('button',name='ویرایش ردیف ۱').click()
  expect(page.locator('#grams')).to_have_value('۱')
  expect(page.locator('#form-error')).to_contain_text('قلم تازه')
  expect(page.locator('#add-line')).to_have_text('افزودن به پیش‌فاکتور')
  page.locator('#discard-line').click()
  expect(page.locator('#grams')).to_have_value('')
  page.locator('#prepare').click()
  expect(page.locator('#totals')).to_contain_text('۶۰٬۳۰۰٬۰۰۰')
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#side').select_option('sell')
  expect(page.locator('#print')).to_be_disabled()
  page.locator('#prepare').click()
  expect(page.locator('#totals')).to_contain_text('۵۹٬۷۰۰٬۰۰۰')
  expect(page.locator('#totals')).to_contain_text('مبلغ قابل دریافت')
  page.locator('#price-source').select_option('manual')
  page.locator('#item').fill('<script>alert("x")</script>')
  page.locator('#grams').fill('١')
  page.locator('#price').fill('۱۰۰۰')
  page.locator('#fee').fill('۰')
  page.locator('#add-line').click()
  page.locator('#prepare').click()
  expect(page.locator('#paper-rows tr')).to_have_count(2)
  expect(page.locator('#totals')).to_contain_text('۵۹٬۷۰۱٬۰۰۰')
  expect(page.locator('#paper-rows')).to_contain_text('<script>alert("x")</script>')
  page.get_by_role('button',name='ویرایش ردیف ۱').click()
  page.locator('#grams').fill('۳')
  page.get_by_role('button',name='ویرایش ردیف ۲').click()
  expect(page.locator('#grams')).to_have_value('۳')
  expect(page.locator('#form-error')).to_contain_text('ویرایش فعلی')
  page.get_by_role('button',name='حذف ردیف ۱').click()
  expect(page.locator('#line-editors li')).to_have_count(2)
  expect(page.locator('#grams')).to_have_value('۳')
  page.locator('#add-line').click()
  page.get_by_role('button',name='حذف ردیف ۲').click()
  page.locator('#prepare').click()
  expect(page.locator('#paper-rows tr')).to_have_count(1)
  expect(page.locator('#totals')).to_contain_text('۸۹٬۵۵۰٬۰۰۰')
  assert all(method=='GET' and url.split('?')[0]=='https://raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data/latest.json' for method,url in sent),sent
  page.reload()
  expect(page.locator('#prepare')).to_be_disabled()
  assert page.locator('#recipient').input_value()==''
  cx.set_offline(True)
  page.goto(base+'invoice.html?offline=1',wait_until='domcontentloaded')
  expect(page.locator('#prepare')).to_be_disabled()
  page.locator('#price-source').select_option('manual')
  for id,val in [('grams','۲'),('price','۳۰۰۰۰۰۰۰'),('fee','۰٫۵')]:
   page.locator('#'+id).fill(val)
  page.locator('#add-line').click()
  page.locator('#prepare').click()
  expect(page.locator('#totals')).to_contain_text('۶۰٬۳۰۰٬۰۰۰')
  assert not errors, errors
  print(device,'PASS',pdf.stat().st_size,'bytes; PDF text, purchase/sale, two rows, edit/delete, privacy, reload, offline')
  cx.close()
 browser.close()
