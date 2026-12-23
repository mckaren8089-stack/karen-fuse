(() => {
  'use strict';
  const KEY='karen-fuse.language.v1';
  const translations = {
  "نبض چندمنبعی بازار طلا، دلار و اونس": "Multi-source gold, dollar and ounce market",
  "Karen Fuse — داشبورد چندمنبعی طلای ۱۸ عیار، دلار، اونس جهانی": "Karen Fuse — Multi-source dashboard for 18K gold, USD and global gold",
  "طلای ۱۸ عیار • مرجع چندمنبعی": "18K gold • multi-source reference",
  "تومان / گرم": "Toman / gram",
  "روند کوتاه مدت طلا": "Short-term gold trend",
  "اختلاف منابع": "Source spread",
  "کمینه منابع": "Lowest source",
  "بیشینه منابع": "Highest source",
  "دلار آزاد • اجماع": "Open-market USD • consensus",
  "خرید بازار": "Market buy",
  "فروش بازار": "Market sell",
  "XAU/USD • اونس جهانی": "XAU/USD • Global ounce",
  "دلار / اونس تروا": "USD / troy ounce",
  "فیوز بازار": "Market freshness",
  "در حال همگام‌سازی": "Synchronizing",
  "تازگی Snapshot و فاصله زمانی جمع‌آوری": "Snapshot freshness and collection interval",
  "منابع فعال": "Active sources",
  "بازار در یک نگاه": "Market at a glance",
  "به‌روزرسانی": "Refresh",
  "روند بازار • لمس کن و روی خط حرکت بده": "Market trend • touch and drag along the line",
  "طلای ۱۸ عیار": "18K gold",
  "دارایی نمودار": "Chart asset",
  "طلا": "Gold",
  "دلار": "USD",
  "اونس": "Ounce",
  "۱س": "1h",
  "۶س": "6h",
  "۲۴س": "24h",
  "۳روز": "3d",
  "۷روز": "7d",
  "۳۰روز": "30d",
  "۹۰روز": "90d",
  "۱سال": "1y",
  "منبع نمودار:": "Chart source:",
  "آخرین نقطه:": "Latest point:",
  "وضعیت پیوستگی:": "Continuity:",
  "تغییر بازه": "Range change",
  "کمینه": "Low",
  "بیشینه": "High",
  "دادهٔ موجود": "Data coverage",
  "نمودار تعاملی بازار": "Interactive market chart",
  "برای این بازه هنوز دادهٔ کافی در دسترس نیست.": "Not enough data for this range yet.",
  "روی نمودار لمس کن و بکش؛ قیمت و زمان نزدیک‌ترین نقطه نشان داده می‌شود. نقاط واقعی با نقطه مشخص‌اند و فاصله‌های بدون Snapshot فقط با خط نقطه‌چین کم‌رنگ به هم متصل می‌شوند؛ این خط دادهٔ ساختگی نیست.": "Touch and drag the chart to see the nearest price and time. Dots mark actual observations; gaps without snapshots are joined by a faint dashed line, not fabricated observations.",
  "ابزارها: ماشین‌حساب و فاکتور": "Tools: calculator and invoice",
  "پیش‌فاکتور لحظه‌ای": "Live estimate",
  "تومان ↔ طلا با کارمزد واقعی": "Toman ↔ gold with transaction fee",
  "خرید": "Buy",
  "فروش": "Sell",
  "کارمزد (%)": "Fee (%)",
  "مبلغ تومان": "Amount (toman)",
  "مقدار طلا (گرم)": "Gold weight (g)",
  "Estimate / پیش‌فاکتور": "Estimate",
  "جهت": "Direction",
  "قیمت مرجع ۱۸ عیار": "18K reference price",
  "ورودی": "Input",
  "نتیجه ناخالص": "Gross result",
  "درصد کارمزد": "Fee rate",
  "مبلغ کارمزد": "Fee amount",
  "نتیجه نهایی تخمینی": "Estimated final result",
  "زمان مرجع": "Reference time",
  "تعداد منابع طلا": "Gold source count",
  "کیفیت داده": "Data quality",
  "هرکدام از «تومان» یا «گرم» را تغییر بده؛ فیلد دیگر بر اساس قیمت مرجع همان لحظه و کارمزد انتخابی محاسبه می‌شود.": "Change either toman or grams; the other field is calculated from the current reference price and chosen fee.",
  "ابزار فاکتور": "Invoice tool",
  "ایجاد فاکتور": "Create invoice",
  "محاسبهٔ فعلی به پیش‌فاکتور منتقل می‌شود؛ صدور با تأیید توست.": "The current calculation carries into the draft; issuance requires your confirmation.",
  "اطلاعیهٔ کارن‌فیوز": "Karen Fuse notice",
  "آنلاین": "Online",
  "آفلاین": "Offline",
  "صدور فاکتور طلا | کارن فیوز": "Gold invoice | Karen Fuse",
  "بازگشت به داشبورد کارن فیوز": "Back to Karen Fuse dashboard",
  "صدور فاکتور طلا": "Gold invoice",
  "اقلام را وارد کن، فاکتور را پیش‌نمایش بگیر و چاپ یا به‌صورت PDF ذخیره کن. اطلاعات فرم فقط تا وقتی این صفحه باز است می‌ماند و ارسال نمی‌شود.": "Enter items, preview the invoice, then print or save as PDF. Form data stays in this page while it is open and is not transmitted.",
  "مشخصات فاکتور": "Invoice details",
  "نوع معامله": "Transaction type",
  "خرید — مبلغ قابل پرداخت": "Buy — amount payable",
  "فروش — مبلغ قابل دریافت": "Sell — amount receivable",
  "شمارهٔ فاکتور (اختیاری)": "Invoice number (optional)",
  "تاریخ": "Date",
  "صادرکننده (اختیاری)": "Issuer (optional)",
  "طرف معامله (اختیاری)": "Counterparty (optional)",
  "پیش‌فاکتور": "Draft invoice",
  "شرح قلم": "Item description",
  "وزن (گرم)": "Weight (g)",
  "قیمت هر گرم (تومان)": "Price per gram (toman)",
  "کارمزد (درصد)": "Fee (%)",
  "۲": "2",
  "۳۰٬۰۰۰٬۰۰۰": "30,000,000",
  "افزودن به پیش‌فاکتور": "Add to draft",
  "پاک‌کردن قلم ثبت‌نشده": "Discard unadded item",
  "لغو ویرایش": "Cancel edit",
  "اقلام افزوده‌شده": "Added items",
  "توضیحات (اختیاری)": "Notes (optional)",
  "چاپ / ذخیرهٔ PDF": "Print / save PDF",
  "برای ایجاد فاکتور، اول یک ردیف به پیش‌فاکتور اضافه کن.": "Add an item to the draft first.",
  "کارن فیوز": "Karen Fuse",
  "فاکتور طلا": "Gold invoice",
  "اقلام فاکتور • مبالغ به تومان": "Invoice items • amounts in toman",
  "ردیف": "Row",
  "شرح": "Description",
  "قیمت هر گرم": "Price per gram",
  "بهای طلا": "Gold value",
  "کارمزد": "Fee",
  "مبلغ ردیف": "Line total",
  "این برگه ثبت محاسبه است، نه صورتحساب رسمی یا مالیاتی. کارمزد خرید اضافه و کارمزد فروش کسر می‌شود. بهای طلا و کارمزد هر ردیف به نزدیک‌ترین تومان گرد می‌شوند.": "This sheet records a calculation; it is not an official or tax invoice. Buy fees are added and sell fees deducted. Gold value and fee are rounded to the nearest toman for each line.",
  "بازگشت به ویرایش": "Back to editing",
  "٪": "%",
  " ثانیه": " sec",
  " دقیقه": " min",
  " ساعت": " hr",
  " روز": " days",
  " پیش": " ago",
  "بالا": "High",
  "متوسط": "Medium",
  "پایین": "Low",
  "تک‌منبع": "Single source",
  "ناموجود": "Unavailable",
  "خرید/فروش: ": "Buy/sell: ",
  " • عدد بزرگ: اجماع": " • Main value: consensus",
  "عدد بزرگ: اجماع منابع": "Main value: source consensus",
  "منبع ": "Sources: ",
  " • کیفیت ": " • Quality: ",
  " • اختلاف ": " • Spread: ",
  "تغییر نسبت به نخستین دادهٔ موجود در یک ساعت اخیر": "Change from the earliest observation in the past hour",
  "<۱د": "<1m",
  "د": "m",
  "بازار تازه": "Fresh market data",
  "آخرین Snapshot نزدیک به چرخه هدف است": "Latest snapshot is close to the target interval",
  "کمی تأخیر": "Slight delay",
  "GitHub Actions با تأخیر اجرا شده است": "GitHub Actions ran late",
  "داده کهنه": "Stale data",
  "شکاف زمانی وجود دارد؛ عدد ساختگی جایگزین نمی‌شود": "A collection gap exists; no invented values replace it",
  "مرجع طلا": "Gold reference",
  "دلار آزاد": "Open-market USD",
  "تومان": "Toman",
  "قیمت منبع": "Source quote",
  "خرید ": "Buy ",
  " • فروش ": " • Sell ",
  "اونس جهانی": "Global ounce",
  "اونس / دلار": "Ounce / USD",
  "منبع سالمی موجود نیست.": "No healthy source available.",
  "طلا ": "Gold: ",
  " منبع • دلار ": " sources • USD: ",
  " منبع • اونس ": " sources • Ounce: ",
  " منبع": " sources",
  " • خارج از اجماع: ": " • Excluded from consensus: ",
  "، ": ", ",
  "اجماع Karen Fuse": "Karen Fuse consensus",
  "اجماع Karen Fuse • آرشیو فشرده": "Karen Fuse consensus • compact archive",
  "TGJU • تاریخچه روزانه": "TGJU • daily history",
  "داده کافی برای این بازه هنوز در دسترس نیست": "Not enough data for this range yet",
  "اونس جهانی طلا": "Global gold ounce",
  "بدون داده": "No data",
  " شکاف بین نقاط": " gaps between observations",
  "آخرین داده ": "Latest data ",
  " قبل": " ago",
  "بزرگ‌ترین ": "Largest: ",
  "کندل روزانه": "Daily candle",
  "بدون شکاف بزرگ": "No major gaps",
  " گرم": " g",
  " تومان": " toman",
  " تومان • ": " toman • ",
  "اجماع بازار": "Market consensus",
  "مرجع: اجماع بازار • Snapshot ": "Reference: market consensus • Snapshot ",
  "وزن": "Weight",
  "بهای طلا (کمتر از یک تومان)": "Gold value (below one toman)",
  "تغییر قلم فعلی را ثبت یا ویرایش را لغو کن.": "Save the current edit or cancel it.",
  "قبل از صدور، قلم فعلی را اضافه یا پاک کن.": "Add or discard the current item before issuing.",
  "برای صدور، «ایجاد فاکتور» را بزن.": "Select “Create invoice” to issue.",
  "ویرایش": "Edit",
  "حذف": "Remove",
  "ویرایش ردیف ": "Edit row ",
  "حذف ردیف ": "Remove row ",
  "قبل از رفتن به ردیف دیگر، ویرایش فعلی را ثبت یا لغو کن.": "Save or cancel the current edit before moving to another row.",
  "قبل از ویرایش ردیف‌ ثبت‌شده، قلم تازه را اضافه یا پاک کن.": "Add or discard the new item before editing a saved row.",
  "ثبت تغییر ردیف": "Save row edit",
  "قبل از حذف این ردیف، ویرایش فعلی را ثبت یا لغو کن.": "Save or cancel the current edit before removing this row.",
  "مقدار «": "Check “",
  "» را بررسی کن. وزن تا ۶ رقم اعشار، قیمت به تومان کامل و کارمزد تا ۱۰۰٪ پذیرفته می‌شود.": "”. Weight allows 6 decimals, price whole toman and fee up to 100%.",
  "حداکثر ۱۰۰ قلم در یک فاکتور.": "Maximum 100 items per invoice.",
  " قلم ثبت شد.": " items saved.",
  "آیا فاکتور صادر شود؟": "Issue the invoice?",
  "فاکتور خرید طلا": "Gold purchase invoice",
  "فاکتور فروش طلا": "Gold sale invoice",
  "شماره": "Number",
  "صادرکننده": "Issuer",
  "طرف معامله": "Counterparty",
  "افزایش کارمزد": "Fee addition",
  "کسر کارمزد": "Fee deduction",
  "وزن کل": "Total weight",
  "جمع بهای طلا": "Total gold value",
  "جمع کارمزد افزوده": "Total fees added",
  "جمع کارمزد کسرشده": "Total fees deducted",
  "مبلغ قابل پرداخت": "Amount payable",
  "مبلغ قابل دریافت": "Amount receivable",
  "توضیحات: ": "Notes: ",
  "فاکتور آمادهٔ چاپ یا ذخیرهٔ PDF است.": "Invoice is ready to print or save as PDF.",
  "محاسبهٔ ماشین‌حساب به پیش‌فاکتور اضافه شد. برای صدور، «ایجاد فاکتور» را بزن.": "The calculator estimate was added to the draft. Select “Create invoice” to issue.",
  "راوی: ": "Notice: "
};
  let language='fa';
  try { if(localStorage.getItem(KEY)==='en') language='en'; } catch {}
  const t = value => language==='en' && Object.hasOwn(translations,value) ? translations[value] : value;
  const sourceNames={alanchand:'Alan Chand',tgju:'TGJU',estjt:'Tehran Gold Union',pashizi:'Pashizi',zarscan:'Zarscan',geram18:'Geram 18',navasan_widget:'Navasan',gold_api:'Gold API',tgju_xau:'TGJU Gold Ounce'};
  const sourceName = (key,value) => language==='en' && Object.hasOwn(sourceNames,key) ? sourceNames[key] : value;
  const numberFormat=options=>{const fa=new Intl.NumberFormat('fa-IR',options),en=new Intl.NumberFormat('en-GB',options);return {format:value=>(language==='en'?en:fa).format(value)};};
  const dateFormat=options=>{const fa=new Intl.DateTimeFormat('fa-IR',options),en=new Intl.DateTimeFormat('en-GB',options);return {format:value=>(language==='en'?en:fa).format(value)};};
  // Only nodes present in the authored DOM are translated. Never traverse user or remote content.
  const initialText=[];
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=walker.nextNode();n;n=walker.nextNode()){
    if(n.parentElement.closest('script,style,textarea')) continue;
    const original=n.nodeValue, key=original.trim();
    if(Object.hasOwn(translations,key)) initialText.push({n,original,key});
  }
  const initialAttributes=[];
  document.querySelectorAll('[aria-label],[placeholder],meta[name="description"]').forEach(el=>{
    for(const name of ['aria-label','placeholder','content']){
      const original=el.getAttribute(name);
      if(original!==null&&Object.hasOwn(translations,original)) initialAttributes.push({el,name,original});
    }
  });
  const buttons=document.querySelectorAll('[data-language-toggle]');
  const originalTitle=document.title;
  function paint(){
    document.documentElement.lang=language;
    document.documentElement.dir=language==='en'?'ltr':'rtl';
    document.title=t(originalTitle);
    for(const {n,original,key} of initialText) if(n.isConnected) n.nodeValue=original.replace(key,t(key));
    for(const {el,name,original} of initialAttributes) el.setAttribute(name,t(original));
    buttons.forEach(button=>{
      button.textContent=language==='fa'?'EN':'FA';
      button.setAttribute('lang',language==='fa'?'en':'fa');
      button.setAttribute('aria-label',language==='fa'?'Switch to English':'تغییر زبان به فارسی');
    });
  }
  buttons.forEach(button=>button.addEventListener('click',()=>{
    language=language==='fa'?'en':'fa';
    try { localStorage.setItem(KEY,language); } catch {}
    paint();
    window.dispatchEvent(new Event('karen-fuse-language-change'));
  }));
  window.KarenLanguage={t,sourceName,numberFormat,dateFormat,get language(){return language;}};
  paint();
})();
