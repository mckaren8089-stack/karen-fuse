(function (root) {
  'use strict';

  const scales = { grams: 1_000_000n, price: 1n, fee: 10_000n, budget: 1n };
  const feeDivisor = 100n * scales.fee;
  const bounds = { grams: 1_000_000_000_000n, price: 1_000_000_000_000n, fee: feeDivisor, budget: 2_000_000_000_000_000_000n };

  function decimal(raw, key) {
    const fixed = { grams: 6, price: 0, fee: 4, budget: 0 }[key];
    const t = String(raw).trim().replace(/[۰-۹٠-٩]/g, c => String(c.charCodeAt(0) & 15))
      .replace(/٫/g, '.').replace(/٬/g, ',');
    if (t.length > 36 || !/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?$/.test(t)) return null;
    const [whole, fraction = ''] = t.replace(/,/g, '').split('.');
    if (fraction.length > fixed) return null;
    const n = BigInt(whole) * scales[key] + BigInt(fraction.padEnd(fixed, '0') || '0');
    return n <= bounds[key] ? n : null;
  }

  function rh(n, d) { return (n + d / 2n) / d; }

  function calcRow(row, side) {
    const base = rh(row.grams * row.price, scales.grams);
    // Round visible ledger line items first; the PDF always adds up exactly.
    const fee = rh(base * row.fee, feeDivisor);
    return { base, fee, final: side === 'sell' ? base - fee : base + fee };
  }

  const selectors = { grams: 'وزن', price: 'قیمت هر گرم', fee: 'درصد کارمزد' };
  function parseRow(values) {
    const grams = decimal(values.grams, 'grams'), price = decimal(values.price, 'price'), fee = decimal(values.fee, 'fee');
    if (grams === null || grams === 0n) return { error: selectors.grams };
    if (price === null || price === 0n) return { error: selectors.price };
    if (fee === null) return { error: selectors.fee };
    const row = { grams, price, fee, item: String(values.item || '').trim().slice(0, 100) || 'طلای ۱۸ عیار' };
    return calcRow(row, 'buy').base > 0n ? { row } : { error: 'بهای طلا (کمتر از یک تومان)' };
  }

  function calculate(rows, side) {
    return rows.reduce((sums, row) => {
      const r = calcRow(row, side);
      return { grams: sums.grams + row.grams, base: sums.base + r.base, fee: sums.fee + r.fee, final: sums.final + r.final };
    }, { grams: 0n, base: 0n, fee: 0n, final: 0n });
  }

  // Use the same rounding as the printed ledger. Never exceed a target amount.
  function weightForBudget(budget, price, fee, side) {
    if (budget === null || budget <= 0n || price === null || price <= 0n || fee === null ||
        (side === 'sell' && fee === feeDivisor)) return null;
    let lo = 0n, hi = bounds.grams;
    if (calcRow({grams:hi,price,fee},side).final < budget) return null;
    while (lo < hi) {
      const mid = (lo + hi + 1n) / 2n;
      if (calcRow({grams:mid,price,fee},side).final <= budget) lo = mid;
      else hi = mid - 1n;
    }
    return lo > 0n && calcRow({grams:lo,price,fee},side).final > 0n ? lo : null;
  }

  function marketQuote(snapshot, now = Date.now()) {
    const price = snapshot?.consensus?.gold18_toman;
    const timestamp = Date.parse(snapshot?.snapshot_ts || snapshot?.generated_at || '');
    const count = snapshot?.source_counts?.gold ?? snapshot?.gold_source_count ?? snapshot?.quality?.gold?.source_count;
    if (!Number.isSafeInteger(price) || price <= 0 || BigInt(price) > bounds.price ||
        !Number.isInteger(count) || count < 2 || !Number.isFinite(timestamp) ||
        timestamp > now + 60000 || now - timestamp > 900000) return null;
    const q = snapshot?.quality?.gold;
    const spread = snapshot?.spread?.gold_pct;
    if (!q || !['medium', 'high'].includes(q.level) || q.source_count !== count ||
        !Number.isFinite(q.spread_pct) || q.spread_pct < 0 || q.spread_pct > 3 ||
        spread !== q.spread_pct) return null;
    return { price: String(price), timestamp, count };
  }
  function gramsText(n) {
    return String(n / scales.grams) + '.' + String(n % scales.grams).padStart(6, '0');
  }

  if (typeof module === 'object' && module.exports) module.exports = { decimal, parseRow, calcRow, calculate, weightForBudget, marketQuote };
  if (!root.document) return;
  const {t,numberFormat,dateFormat}=root.KarenLanguage||{t:v=>v,numberFormat:o=>new Intl.NumberFormat('fa-IR',o),dateFormat:o=>new Intl.DateTimeFormat('fa-IR',o)};
  const amount=numberFormat();
  const weight=numberFormat({maximumFractionDigits:6});
  const percent=numberFormat({maximumFractionDigits:4});
  const by = id => document.getElementById(id);
  const node = (tag, text) => { const el = document.createElement(tag); el.textContent = text; return el; };
  const g = n => weight.format(Number(n) / Number(scales.grams));
  const f = n => percent.format(Number(n) / Number(scales.fee));
  const fm = n => amount.format(n);
  const inputIds = ['item', 'grams', 'price', 'fee'];
  const rowValues = () => Object.fromEntries(inputIds.map(id => [id, by(id).value]));
  const rows = [];
  let editing = null;
  let issued = false;
  let currentQuote = null, quoteBusy = false, lockedQuote = null;
  const quoteUrl = 'https://raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data/latest.json';
  const quoteDate = dateFormat({dateStyle:'short',timeStyle:'short',timeZone:'Asia/Tehran'});
  function chosenQuote(){
    return lockedQuote || (currentQuote && Date.now()-currentQuote.timestamp <= 900000 ? currentQuote : null);
  }
  function paintQuote(){
    const auto=by('price-source').value==='consensus';
    const q=chosenQuote();
    by('price').readOnly=auto;
    by('refresh-quote').disabled=quoteBusy;
    if(auto) by('price').value=q ? q.price : '';
    by('quote-status').textContent=quoteBusy?t('در حال دریافت اجماع…'):
      auto && q ? (lockedQuote?t('قیمت ثبت‌شدهٔ قلم • '):t('اجماع بازار • ')) + quoteDate.format(new Date(q.timestamp)) + ' • ' + fm(q.count) + t(' منبع')
      : auto ? t('اجماع تازه در دسترس نیست؛ قیمت دستی را انتخاب کن یا دوباره تلاش کن.')
      : t('قیمت دستی؛ بدون تغییر خودکار');
  }
  function recalculate(){
    paintQuote();
    const budgetMode=by('calc-mode').value==='budget';
    by('grams').readOnly=budgetMode;
    by('budget').readOnly=!budgetMode;
    const price=decimal(by('price').value,'price'),fee=decimal(by('fee').value,'fee'),side=by('side').value;
    if(budgetMode) {
      const grams=weightForBudget(decimal(by('budget').value,'budget'),price,fee,side);
      by('grams').value=grams===null?'':gramsText(grams);
    }
    const {row}=parseRow(rowValues());
    const result=row?calcRow(row,side):null;
    if(!budgetMode) by('budget').value=result?String(result.final):'';
    const preview=by('line-calc');preview.replaceChildren();
    if(result){
      addPair(preview,t('بهای طلا'),fm(result.base)+t(' تومان'));
      addPair(preview,t('کارمزد'),fm(result.fee)+t(' تومان'));
      addPair(preview,side==='buy'?t('مبلغ قابل پرداخت'):t('مبلغ قابل دریافت'),fm(result.final)+t(' تومان'));
      if(budgetMode) addPair(preview,t('اختلاف با مبلغ ورودی'),fm(decimal(by('budget').value,'budget')-result.final)+t(' تومان'));
    }
    by('add-line').disabled=!result || (budgetMode && result.final===0n);
  }
  async function refreshQuote(){
    if(quoteBusy)return;
    quoteBusy=true;paintQuote();
    try {
      const response=await fetch(quoteUrl,{method:'GET',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
      if(!response.ok)throw new Error('quote unavailable');
      currentQuote=marketQuote(await response.json());
    }catch{currentQuote=null;}
    finally{quoteBusy=false;recalculate();printState();}
  }

  const now = new Date();
  by('date').value = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');
  const datePrintable = v => dateFormat( { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(v + 'T12:00:00Z'));
  const addPair = (el, name, value) => { el.append(node('dt', name), node('dd', value)); };
  const hasDraft = () => ['item','fee',by('calc-mode').value==='budget'?'budget':'grams'].some(id => by(id).value.trim() !== by(id).defaultValue.trim()) ||
    (by('price-source').value==='manual' && by('price').value.trim() !== '');
  function printState() {
    by('prepare').disabled = rows.length === 0 || editing !== null || hasDraft();
    by('discard-line').hidden = editing !== null || !hasDraft();
    by('print').disabled = !issued;
    by('paper').hidden = !issued;
    by('paper-actions').hidden = !issued;
  }
  function invalidate() {
    issued = false;
    printState();
    by('hint').textContent = editing !== null ? t('تغییر قلم فعلی را ثبت یا ویرایش را لغو کن.')
      : hasDraft() ? t('قبل از صدور، قلم فعلی را اضافه یا پاک کن.')
      : rows.length ? t('برای صدور، «ایجاد فاکتور» را بزن.') : t('برای ایجاد فاکتور، اول یک ردیف به پیش‌فاکتور اضافه کن.');
  }
  function resetForm() {
    editing = null;
    by('line-form').reset();
    lockedQuote=null;
    recalculate();
    by('add-line').textContent = t('افزودن به پیش‌فاکتور');
    by('cancel-edit').hidden = true;
    by('form-error').textContent = '';
  }
  function renderEditors() {
    const list = by('line-editors');
    list.replaceChildren();
    rows.forEach((r, i) => {
      const li = node('li', '');
      li.append(node('span', fm(i + 1) + ' · ' + (r.input.item.trim()?r.item:t(r.item)) + ' · ' + g(r.grams) + t(' گرم') + ' · ' + (r.quote?t('اجماع بازار'):t('قیمت دستی'))));
      const edit = node('button', t('ویرایش')), remove = node('button', t('حذف'));
      edit.type = remove.type = 'button';
      edit.setAttribute('aria-label', t('ویرایش ردیف ') + fm(i + 1));
      remove.setAttribute('aria-label', t('حذف ردیف ') + fm(i + 1));
      edit.onclick = () => {
        if (editing === i) { by('item').focus(); return; }
        if (editing !== null || hasDraft()) {
          by('form-error').textContent = editing !== null
            ? t('قبل از رفتن به ردیف دیگر، ویرایش فعلی را ثبت یا لغو کن.')
            : t('قبل از ویرایش ردیف‌ ثبت‌شده، قلم تازه را اضافه یا پاک کن.');
          by('item').focus();
          return;
        }
        editing = i;
        by('price-source').value=r.quote?'consensus':'manual';
        lockedQuote=r.quote||null;
        by('calc-mode').value='weight';
        for (const id of inputIds) by(id).value = r.input[id];
        recalculate();
        by('add-line').textContent = t('ثبت تغییر ردیف');
        by('cancel-edit').hidden = false;
        by('form-error').textContent = '';
        invalidate();
        by('item').focus();
      };
      remove.onclick = () => {
        if (editing === i) {
          by('form-error').textContent = t('قبل از حذف این ردیف، ویرایش فعلی را ثبت یا لغو کن.');
          by('item').focus();
          return;
        }
        rows.splice(i, 1);
        if (editing !== null && editing > i) editing--;
        renderEditors();
        invalidate();
        by('item').focus();
      };
      const actions = node('span', '');
      actions.classList.add('actions');
      actions.append(edit, remove);
      li.append(actions);
      list.append(li);
    });
  }

  by('line-form').addEventListener('submit', event => {
    event.preventDefault();
    recalculate();
    const input = rowValues();
    const { row, error } = parseRow(input);
    if (error) {
      by('form-error').textContent = t('مقدار «') + t(error) + t('» را بررسی کن. وزن تا ۶ رقم اعشار، قیمت به تومان کامل و کارمزد تا ۱۰۰٪ پذیرفته می‌شود.');
      return;
    }
    if (editing === null && rows.length >= 100) {
      by('form-error').textContent = t('حداکثر ۱۰۰ قلم در یک فاکتور.');
      return;
    }
    const quote=by('price-source').value==='consensus'?chosenQuote():null;
    if(by('price-source').value==='consensus'&&!quote) return;
    if (by('add-line').disabled) return;
    if (editing === null) rows.push({ ...row, input, quote });
    else rows[editing] = { ...row, input, quote };
    resetForm();
    renderEditors();
    invalidate();
    by('hint').textContent = fm(rows.length) + t(' قلم ثبت شد.');
    by('item').focus();
  });
  by('cancel-edit').onclick = () => { resetForm(); invalidate(); };
  by('discard-line').onclick = () => { resetForm(); invalidate(); by('item').focus(); };
  for (const id of [...inputIds,'budget']) by(id).addEventListener('input', () => {recalculate();invalidate();});
  by('price-source').addEventListener('change',()=>{
    lockedQuote=null;
    if(by('price-source').value==='manual') by('price').value='';
    recalculate();invalidate();
  });
  by('calc-mode').addEventListener('change',()=>{recalculate();invalidate();});
  by('refresh-quote').onclick=()=>{lockedQuote=null;by('price-source').value='consensus';void refreshQuote();invalidate();};
  for (const id of ['side', 'reference', 'date', 'issuer', 'recipient', 'notes']) by(id).addEventListener('input', () => {if(id==='side')recalculate();invalidate();});
  by('prepare').onclick = () => {
    if (!rows.length || editing !== null || hasDraft() || !by('date').reportValidity()) return;
    if (!window.confirm(t('آیا فاکتور صادر شود؟'))) return;
    renderPaper();
    by('paper').focus();
  };
  function renderPaper(){
    const side = by('side').value;
    const buy = side === 'buy';
    const info = by('doc-info');
    info.replaceChildren();
    by('paper-title').textContent = buy ? t('فاکتور خرید طلا') : t('فاکتور فروش طلا');
    addPair(info, t('تاریخ'), datePrintable(by('date').value));
    for (const [id, label] of [['reference', t('شماره')], ['issuer', t('صادرکننده')], ['recipient', t('طرف معامله')]]) {
      const v = by(id).value.trim();
      if (v) addPair(info, label, v);
    }
    const labels = [t('ردیف'), t('شرح'), t('وزن (گرم)'), t('قیمت هر گرم'), t('بهای طلا'), buy ? t('افزایش کارمزد') : t('کسر کارمزد'), t('مبلغ ردیف')];
    by('paper-rows').replaceChildren(...rows.map((row, i) => {
      const tr = node('tr', '');
      const { base, fee, final } = calcRow(row, side);
      const vals = [fm(i + 1), row.input.item.trim()?row.item:t(row.item), g(row.grams), fm(row.price) + ' (' + (row.quote?t('اجماع بازار'):t('قیمت دستی')) + ')', fm(base), fm(fee) + ' (' + f(row.fee) + t('٪') + ')', fm(final)];
      vals.forEach((val, j) => {
        const td = node('td', val);
        td.dataset.caption = labels[j];
        tr.append(td);
      });
      return tr;
    }));
    const totals = by('totals');
    const sums = calculate(rows, side);
    totals.replaceChildren();
    addPair(totals, t('وزن کل'), g(sums.grams) + t(' گرم'));
    addPair(totals, t('جمع بهای طلا'), fm(sums.base) + t(' تومان'));
    addPair(totals, buy ? t('جمع کارمزد افزوده') : t('جمع کارمزد کسرشده'), fm(sums.fee) + t(' تومان'));
    addPair(totals, buy ? t('مبلغ قابل پرداخت') : t('مبلغ قابل دریافت'), fm(sums.final) + t(' تومان'));
    const notes = by('notes').value.trim();
    by('paper-notes').textContent = notes ? t('توضیحات: ') + notes : '';
    by('paper-notes').hidden = !notes;
    issued = true;
    printState();
    by('hint').textContent = t('فاکتور آمادهٔ چاپ یا ذخیرهٔ PDF است.');
  }
  root.addEventListener('karen-fuse-language-change',()=>{
    renderEditors();
    recalculate();
    by('add-line').textContent=editing===null?t('افزودن به پیش‌فاکتور'):t('ثبت تغییر ردیف');
    by('form-error').textContent='';
    if(issued) renderPaper();else invalidate();
  });
  by('print').onclick = by('print-from-paper').onclick = () => { if (issued) window.print(); };
  try {
    const key = 'karen-fuse-invoice-handoff-v1';
    const saved = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    const transfer = saved ? JSON.parse(saved) : null;
    if (transfer && Date.now() >= transfer.createdAt && Date.now() - transfer.createdAt < 60000 &&
        ['buy', 'sell'].includes(transfer.direction) &&
        ['grams', 'price', 'fee'].every(id => typeof transfer[id] === 'string')) {
      const input = { item: '', grams: transfer.grams, price: transfer.price, fee: transfer.fee };
      const { row } = parseRow(input);
      if (row) {
        by('side').value = transfer.direction;
        const suppliedQuote=marketQuote(transfer.quote);
        if (suppliedQuote?.price === input.price) {
          rows.push({ ...row, input, quote:suppliedQuote });
          renderEditors();
          by('hint').textContent = t('محاسبهٔ ماشین‌حساب به پیش‌فاکتور اضافه شد. برای صدور، «ایجاد فاکتور» را بزن.');
        } else {
          by('hint').textContent = t('اجماع تازه در دسترس نیست؛ قیمت دستی را انتخاب کن یا دوباره تلاش کن.');
        }
      }
    }
  } catch { /* No durable storage or network transfer is needed for the editor. */ }
  recalculate();
  printState();
  void refreshQuote();
})(globalThis);
