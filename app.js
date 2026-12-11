(() => {
  'use strict';

  const VERSION = '0.6.3';
  const ESTIMATE_LIMIT = 100;
  const RAW_BASE = 'https://raw.githubusercontent.com/mckaren8089-stack/karen-fuse/main/data';
  const EXPECTED_DATA_SECONDS = 300;
  const LATEST_POLL_MS = 60_000;
  const HISTORY_POLL_MS = 315_000;
  const LONG_HISTORY_POLL_MS = 30 * 60_000;
  const LOCAL_HISTORY_LIMIT = 1000;
  const GAP_WARN_MS = 45 * 60 * 1000;

  const nf = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const pf = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const gf = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 0, maximumFractionDigits: 4 });
  const xf = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dtf = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short', timeStyle: 'short' });

  const $ = id => document.getElementById(id);
  const ids = [
    'netStatus','dataAge','goldPrice','goldMove','goldSpread','goldMin','goldMax','goldSpark',
    'usdPrice','usdMove','usdBuy','usdSell','usdSourceNote',
    'xauPrice','xauSourceNote',
    'fuseRing','fuseMinutes','fuseState','fuseDetail',
    'refreshMarket','sourceGrid','sourceFooter',
    'chartTitle','marketChart','chartEmpty','chartTooltip','chartSource','chartLastPoint','chartGap',
    'rangeChange','rangeLow','rangeHigh','rangeCoverage',
    'calcBuy','calcSell','calcReference','calcFee','calcToman','calcGold','calcReferenceNote',
    'invoiceDirection','invoiceReference','invoiceInput','invoiceGross','invoiceFeePct','invoiceFeeAmount',
    'invoiceFeeLabel','invoiceFinalLabel','invoiceFinal','invoiceTimestamp','invoiceSourceCount','invoiceSpread','invoiceQuality',
    'calcManualPriceLabel','calcManualPrice','calcError','estimateAdd','estimateEmpty',
    'estimateTableWrap','estimateRows','estimateTotals','estimatePrint','estimateMarkdown','estimateStatus'
  ];
  const els = Object.fromEntries(ids.map(id => [id, $(id)]));

  const state = {
    version: VERSION,
    calculator: {
      direction: 'buy',
      reference: 'market',
      manualPrice: null,
      buyFeePct: 0.5,
      sellFeePct: 0.5,
      lastInput: 'toman',
      toman: null,
      gold: null
    },
    lastMarket: null,
    marketHistory: []
  };

  let estimateRows=[];
  let currentEstimate=null;
  let latest = state.lastMarket || null;
  let history = Array.isArray(state.marketHistory) ? state.marketHistory : [];
  let compactHistory = [];
  let dailyHistory = null;
  let chartAsset = 'gold';
  let chartHours = 24;
  let chartHoverIndex = null;
  let chartRender = null;
  let chartHoverTimer = null;
  let refreshBusy = false;

  function money(v){ return Number.isFinite(Number(v)) && Number(v)>0 ? nf.format(Math.round(Number(v))) : '—'; }
  function grams(v){ return Number.isFinite(Number(v)) && Number(v)>0 ? gf.format(Number(v)) : '—'; }
  function xauMoney(v){ return Number.isFinite(Number(v)) && Number(v)>0 ? '$' + xf.format(Number(v)) : '—'; }
  function pct(v){ return Number.isFinite(Number(v)) ? pf.format(Number(v)) + '٪' : '—'; }
  function signedPct(v){
    if(!Number.isFinite(v)) return '—';
    return (v>0?'+':'') + pf.format(v) + '٪';
  }
  function ageSeconds(ts){
    const t = new Date(ts || 0).getTime();
    if(!Number.isFinite(t) || !t) return Infinity;
    return Math.max(0,(Date.now()-t)/1000);
  }
  function ageLabel(ts){
    const s=ageSeconds(ts);
    if(!Number.isFinite(s)) return '—';
    if(s<60) return nf.format(Math.round(s))+' ثانیه';
    if(s<3600) return nf.format(Math.round(s/60))+' دقیقه';
    if(s<86400) return nf.format(Math.round(s/3600))+' ساعت';
    return nf.format(Math.round(s/86400))+' روز';
  }
  function escapeHtml(s){ return String(s ?? '').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c])); }
  function snapshotTs(){ return latest?.snapshot_ts || latest?.generated_at || null; }
  function qualityLabel(q){
    const level=typeof q==='string'?q:q?.level;
    return ({high:'بالا',medium:'متوسط',low:'پایین',single_source:'تک‌منبع',unavailable:'ناموجود'})[level] || '—';
  }
  function marketConsensusPrice(){
    return Number(latest?.consensus?.gold18_toman || 0) || null;
  }
  async function fetchJson(url){
    const sep=url.includes('?')?'&':'?';
    const r=await fetch(url+sep+'t='+Date.now(),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok) throw new Error('HTTP '+r.status);
    return r.json();
  }

  async function refreshMarket({includeHistory=false,includeLong=false}={}){
    if(refreshBusy) return;
    refreshBusy=true;
    if(els.refreshMarket) els.refreshMarket.textContent='…';

    const tasks=[
      fetchJson(RAW_BASE+'/latest.json'),
      includeHistory?fetchJson(RAW_BASE+'/history.json'):Promise.resolve(null),
      includeLong?fetchJson(RAW_BASE+'/consensus_history.json'):Promise.resolve(null),
      includeLong?fetchJson(RAW_BASE+'/tgju_history.json'):Promise.resolve(null)
    ];
    const [latestResult,historyResult,compactResult,dailyResult]=await Promise.allSettled(tasks);

    if(latestResult.status==='fulfilled'){
      latest=latestResult.value;
      state.lastMarket=latest;
    }else{
      latest=state.lastMarket;
      console.warn('latest refresh failed',latestResult.reason);
    }

    if(includeHistory){
      if(historyResult.status==='fulfilled'){
        const points=Array.isArray(historyResult.value?.points)?historyResult.value.points:[];
        history=points;
        state.marketHistory=points.slice(-LOCAL_HISTORY_LIMIT);
      }else{
        history=Array.isArray(state.marketHistory)?state.marketHistory:[];
        console.warn('history refresh failed',historyResult.reason);
      }
    }else if(!Array.isArray(history) || !history.length){
      history=Array.isArray(state.marketHistory)?state.marketHistory:[];
    }

    if(includeLong){
      if(compactResult.status==='fulfilled') compactHistory=Array.isArray(compactResult.value?.points)?compactResult.value.points:[];
      else console.warn('compact history refresh failed',compactResult.reason);
      if(dailyResult.status==='fulfilled') dailyHistory=dailyResult.value;
      else console.warn('TGJU daily history refresh failed',dailyResult.reason);
    }


    refreshBusy=false;
    if(els.refreshMarket) els.refreshMarket.textContent='↻';
    renderAll();
  }

  function sourceNumbers(asset){
    const values=[];
    Object.values(latest?.sources||{}).forEach(s=>{
      const status=asset==='gold'?s.gold18_status:asset==='usd'?s.usd_status:s.xau_status;
      const v=Number(asset==='gold'?s.gold18_toman:asset==='usd'?s.usd_toman:s.xau_usd);
      if((status==='OK' || (!status && s?.ok)) && v>0) values.push(v);
    });
    return values;
  }

  function pointTs(p){ return new Date(p?.snapshot_ts || p?.ts || 0).getTime(); }
  function pointValue(p,asset){
    if(p?.consensus){
      return Number(asset==='gold'?p.consensus.gold18_toman:asset==='usd'?p.consensus.usd_toman:p.consensus.xau_usd);
    }
    return Number(asset==='gold'?p?.gold18_toman:asset==='usd'?p?.usd_toman:p?.xau_usd);
  }
  function recentPoints(asset,hours=1,source=history){
    const cutoff=Date.now()-hours*3600e3;
    return (source||[])
      .map(p=>({ts:pointTs(p),v:pointValue(p,asset)}))
      .filter(p=>Number.isFinite(p.ts)&&p.ts>=cutoff&&p.v>0)
      .sort((a,b)=>a.ts-b.ts);
  }
  function compactPoints(asset,hours){
    return recentPoints(asset,hours,compactHistory);
  }
  function dailyPoints(asset,hours){
    const key=asset==='gold'?'gold':asset==='usd'?'usd':'xau';
    const rows=dailyHistory?.series?.[key];
    if(!Array.isArray(rows)) return [];
    const cutoff=Date.now()-hours*3600e3;
    return rows.map(r=>({
      ts:new Date(String(r.date)+'T12:00:00Z').getTime(),
      v:Number(r.close),
      low:Number(r.low),
      high:Number(r.high),
      open:Number(r.open)
    })).filter(p=>p.ts>=cutoff&&p.v>0).sort((a,b)=>a.ts-b.ts);
  }
  function moveFromHistory(asset){
    const arr=recentPoints(asset,1);
    if(arr.length<2) return NaN;
    const first=arr[0].v,last=arr[arr.length-1].v;
    return first?((last/first)-1)*100:NaN;
  }

  function renderOverview(){
    if(!latest) return;
    const gold=Number(latest?.consensus?.gold18_toman),usd=Number(latest?.consensus?.usd_toman),xau=Number(latest?.consensus?.xau_usd);
    els.goldPrice.textContent=money(gold);
    els.usdPrice.textContent=money(usd);
    els.xauPrice.textContent=xauMoney(xau);

    setMove(els.goldMove,moveFromHistory('gold'));
    setMove(els.usdMove,moveFromHistory('usd'));

    const gvals=sourceNumbers('gold');
    els.goldSpread.textContent=pct(latest?.spread?.gold_pct);
    els.goldMin.textContent=gvals.length?money(Math.min(...gvals)):'—';
    els.goldMax.textContent=gvals.length?money(Math.max(...gvals)):'—';

    const sources=latest?.sources||{};
    const bidask=Object.values(sources).find(s=>Number(s?.usd_buy_toman)>0&&Number(s?.usd_sell_toman)>0) || {};
    els.usdBuy.textContent=money(bidask.usd_buy_toman);
    els.usdSell.textContent=money(bidask.usd_sell_toman);
    els.usdSourceNote.textContent=bidask?.name
      ? 'خرید/فروش: '+bidask.name+' • عدد بزرگ: اجماع'
      : 'عدد بزرگ: اجماع منابع';

    const xCount=latest?.source_counts?.xau ?? sourceNumbers('xau').length;
    const xSpread=latest?.spread?.xau_pct;
    els.xauSourceNote.textContent='منبع '+nf.format(xCount)+' • کیفیت '+qualityLabel(latest?.quality?.xau)+(Number.isFinite(Number(xSpread))?' • اختلاف '+pct(xSpread):'');

    const ts=snapshotTs();
    els.dataAge.textContent=ageLabel(ts)+' پیش';
    updateFuse(ts);
    drawSpark(els.goldSpark,recentPoints('gold',1),'gold');
  }

  function setMove(el,v){
    if(!el) return;
    el.className='move-badge '+(!Number.isFinite(v)?'neutral':v>0?'pos':v<0?'neg':'neutral');
    el.textContent=Number.isFinite(v)?signedPct(v):'—';
    el.title='تغییر نسبت به نخستین دادهٔ موجود در یک ساعت اخیر';
  }

  function updateFuse(ts){
    if(!els.fuseRing) return;
    const sec=ageSeconds(ts);
    const freshness=Math.max(0,Math.min(100,100-sec/EXPECTED_DATA_SECONDS*100));
    els.fuseRing.style.setProperty('--fresh',freshness+'%');
    els.fuseMinutes.textContent=sec<60?'<۱د':nf.format(Math.round(sec/60))+'د';
    if(sec<=360){
      els.fuseState.textContent='بازار تازه';
      els.fuseState.className='pos';
      els.fuseDetail.textContent='آخرین Snapshot نزدیک به چرخه هدف است';
    }else if(sec<=900){
      els.fuseState.textContent='کمی تأخیر';
      els.fuseState.className='warn';
      els.fuseDetail.textContent='GitHub Actions با تأخیر اجرا شده است';
    }else{
      els.fuseState.textContent='داده کهنه';
      els.fuseState.className='neg';
      els.fuseDetail.textContent='شکاف زمانی وجود دارد؛ عدد ساختگی جایگزین نمی‌شود';
    }
  }

  function renderSources(){
    const sources=latest?.sources||{};
    const preferred=['alanchand','tgju','estjt','navasan_widget','gold_api','tgju_xau','pashizi','zarscan','geram18'];
    const keys=[...preferred.filter(k=>sources[k]),...Object.keys(sources).filter(k=>!preferred.includes(k))];
    const healthy=s=>s?.status==='OK'||(!s?.status&&s?.ok);

    const specs=[
      {
        key:'gold',title:'طلای ۱۸ عیار',unit:'تومان / گرم',
        rows:keys.filter(k=>healthy(sources[k]) && Number(sources[k]?.gold18_toman)>0).map(k=>{
          const s=sources[k];
          return {key:k,name:s.name||k,value:money(s.gold18_toman),detail:'مرجع طلا',time:s.collected_at||s.updated_at};
        })
      },
      {
        key:'usd',title:'دلار آزاد',unit:'تومان',
        rows:keys.filter(k=>healthy(sources[k]) && (Number(sources[k]?.usd_toman)>0||Number(sources[k]?.usd_buy_toman)>0||Number(sources[k]?.usd_sell_toman)>0)).map(k=>{
          const s=sources[k];
          let detail='قیمت منبع';
          if(Number(s.usd_buy_toman)>0&&Number(s.usd_sell_toman)>0){
            detail='خرید '+money(s.usd_buy_toman)+' • فروش '+money(s.usd_sell_toman);
          }
          return {key:k,name:s.name||k,value:money(s.usd_toman||s.usd_sell_toman||s.usd_buy_toman),detail,time:s.collected_at||s.updated_at};
        })
      },
      {
        key:'xau',title:'اونس جهانی',unit:'XAU/USD',
        rows:keys.filter(k=>healthy(sources[k]) && Number(sources[k]?.xau_usd)>0).map(k=>{
          const s=sources[k];
          return {key:k,name:s.name||k,value:xauMoney(s.xau_usd),detail:'اونس / دلار',time:s.collected_at||s.updated_at};
        })
      }
    ];

    els.sourceGrid.innerHTML=specs.map(group=>
      '<section class="asset-source-group asset-source-'+group.key+'">'+
        '<div class="asset-source-heading"><strong>'+group.title+'</strong><span>'+group.unit+'</span></div>'+
        '<div class="asset-source-cards">'+
          (group.rows.length?group.rows.map(row=>
            '<article class="source-tile">'+
              '<div class="source-name"><strong>'+escapeHtml(row.name)+'</strong><i class="live-dot"></i></div>'+
              '<div class="source-quote">'+row.value+'</div>'+
              '<div class="source-detail">'+row.detail+'</div>'+
              '<div class="source-time">'+ageLabel(row.time)+' پیش</div>'+
            '</article>'
          ).join(''):'<div class="source-empty">منبع سالمی موجود نیست.</div>')+
        '</div>'+
      '</section>'
    ).join('');

    const active=keys.filter(k=>healthy(sources[k]));
    const unhealthy=keys.filter(k=>!active.includes(k));
    const counts=latest?.source_counts||{};
    const failedNames=unhealthy.map(k=>{
      const s=sources[k];
      return (s?.name||k)+(s?.status&&s.status!=='MISSING'?' ('+s.status+')':'');
    });
    els.sourceFooter.textContent=
      'طلا '+nf.format(counts.gold??sourceNumbers('gold').length)+' منبع • دلار '+nf.format(counts.usd??sourceNumbers('usd').length)+' منبع • اونس '+nf.format(counts.xau??sourceNumbers('xau').length)+' منبع'+
      (failedNames.length?' • خارج از اجماع: '+failedNames.join('، '):'');
  }

  function selectChartSeries(){
    if(chartHours<=72){
      return {arr:recentPoints(chartAsset,chartHours),source:'اجماع Karen Fuse',mode:'intraday'};
    }
    const compact=compactPoints(chartAsset,chartHours);
    if(compact.length>=2){
      const coverage=(compact[compact.length-1].ts-compact[0].ts)/3600e3;
      if(coverage>=Math.min(chartHours*.8,chartHours-24)){
        return {arr:compact,source:'اجماع Karen Fuse • آرشیو فشرده',mode:'compact'};
      }
    }
    const daily=dailyPoints(chartAsset,chartHours);
    return {arr:daily,source:'TGJU • تاریخچه روزانه',mode:'daily'};
  }

  function updateRangeButtons(){
    document.querySelectorAll('.range-btn').forEach(btn=>{
      const h=Number(btn.dataset.hours);
      let points;
      if(h<=72) points=recentPoints(chartAsset,h);
      else points=compactPoints(chartAsset,h).length>=2?compactPoints(chartAsset,h):dailyPoints(chartAsset,h);
      btn.disabled=points.length<2;
      btn.title=btn.disabled?'داده کافی برای این بازه هنوز در دسترس نیست':'';
      if(btn.classList.contains('active')&&btn.disabled){
        btn.classList.remove('active');
        const fallback=[...document.querySelectorAll('.range-btn')].find(b=>!b.disabled);
        if(fallback){fallback.classList.add('active');chartHours=Number(fallback.dataset.hours);}
      }
    });
  }

  function formatCoverage(h){
    if(h<1) return nf.format(Math.max(1,Math.round(h*60)))+' دقیقه';
    if(h<24) return nf.format(Math.round(h*10)/10)+' ساعت';
    return nf.format(Math.round(h/24*10)/10)+' روز';
  }

  function prepareCanvas(canvas){
    const dpr=Math.max(1,Math.min(2,window.devicePixelRatio||1));
    const rect=canvas.getBoundingClientRect();
    canvas.width=Math.max(1,Math.floor(rect.width*dpr));
    canvas.height=Math.max(1,Math.floor(rect.height*dpr));
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    return {ctx,W:rect.width,H:rect.height};
  }

  function drawMarketChart(){
    updateRangeButtons();
    const {arr,source,mode}=selectChartSeries();
    const canvas=els.marketChart;
    const {ctx,W,H}=prepareCanvas(canvas);
    ctx.clearRect(0,0,W,H);
    els.chartEmpty.hidden=arr.length>=2;

    const titles={gold:'طلای ۱۸ عیار',usd:'دلار آزاد',xau:'اونس جهانی طلا'};
    els.chartTitle.textContent=titles[chartAsset];
    els.chartSource.textContent=source;

    if(arr.length<2){
      els.rangeChange.textContent='—';els.rangeLow.textContent='—';els.rangeHigh.textContent='—';els.rangeCoverage.textContent='—';
      els.chartLastPoint.textContent='بدون داده';
      els.chartGap.textContent='—';
      chartRender=null;
      els.chartTooltip.hidden=true;
      return;
    }

    const now=Date.now();
    const start=now-chartHours*3600e3;
    const end=now;
    const vals=arr.map(p=>p.v);
    const min0=Math.min(...vals),max0=Math.max(...vals);
    const span=Math.max(chartAsset==='xau'?.01:1,max0-min0);
    const min=min0-span*.16,max=max0+span*.16;
    const pad={l:10,r:10,t:22,b:28};
    const x=t=>pad.l+(t-start)*(W-pad.l-pad.r)/(end-start||1);
    const y=v=>H-pad.b-(v-min)*(H-pad.t-pad.b)/(max-min||1);

    ctx.strokeStyle='rgba(119,151,181,.18)';ctx.lineWidth=1;
    for(let i=0;i<4;i++){
      const yy=pad.t+i*(H-pad.t-pad.b)/3;
      ctx.beginPath();ctx.moveTo(pad.l,yy);ctx.lineTo(W-pad.r,yy);ctx.stroke();
    }

    const color=chartAsset==='gold'?'#f6c453':chartAsset==='usd'?'#6bb6ff':'#52d7e8';
    const gapLimit=mode==='intraday'?GAP_WARN_MS:Infinity;

    // Draw only measured continuity as a solid line.
    ctx.beginPath();
    arr.forEach((p,i)=>{
      const px=x(p.ts),py=y(p.v);
      if(!i || (p.ts-arr[i-1].ts)>gapLimit) ctx.moveTo(px,py);
      else ctx.lineTo(px,py);
    });
    ctx.strokeStyle=color;ctx.lineWidth=2.4;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke();

    // Bridge missing collection windows with a clearly dashed, lower-opacity segment.
    // This preserves the visual trend between known observations without pretending
    // that intermediate prices were actually collected.
    if(mode==='intraday'){
      ctx.save();
      ctx.setLineDash([6,6]);
      ctx.strokeStyle='rgba(246,196,83,.42)';
      ctx.lineWidth=1.4;
      for(let i=1;i<arr.length;i++){
        if((arr[i].ts-arr[i-1].ts)<=gapLimit) continue;
        ctx.beginPath();
        ctx.moveTo(x(arr[i-1].ts),y(arr[i-1].v));
        ctx.lineTo(x(arr[i].ts),y(arr[i].v));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Mark every real observation so sparse windows are still readable.
    arr.forEach((p,i)=>{
      ctx.beginPath();
      ctx.arc(x(p.ts),y(p.v),i===arr.length-1?4:2.4,0,Math.PI*2);
      ctx.fillStyle=color;
      ctx.fill();
    });

    const last=arr[arr.length-1];

    ctx.fillStyle='rgba(190,207,223,.72)';ctx.font='10px Tahoma';ctx.textAlign='left';
    const displayValue=v=>chartAsset==='xau'?xauMoney(v):money(v);
    ctx.fillText(displayValue(max0),pad.l+2,pad.t+2);
    ctx.fillText(displayValue(min0),pad.l+2,H-pad.b-5);

    const change=(arr[arr.length-1].v/arr[0].v-1)*100;
    els.rangeChange.textContent=signedPct(change);
    els.rangeChange.className=change>0?'pos':change<0?'neg':'';
    els.rangeLow.textContent=displayValue(min0);
    els.rangeHigh.textContent=displayValue(max0);
    els.rangeCoverage.textContent=formatCoverage((arr[arr.length-1].ts-arr[0].ts)/3600e3);
    els.chartLastPoint.textContent=mode==='daily'?dtf.format(new Date(last.ts)):ageLabel(last.ts)+' پیش';

    let largestGap=0,gapCount=0;
    for(let i=1;i<arr.length;i++){
      const gap=arr[i].ts-arr[i-1].ts;
      largestGap=Math.max(largestGap,gap);
      if(mode==='intraday' && gap>GAP_WARN_MS) gapCount++;
    }
    const tailGap=end-last.ts;
    if(mode==='intraday' && (tailGap>GAP_WARN_MS || largestGap>GAP_WARN_MS)){
      const g=Math.max(tailGap,largestGap);
      const parts=[];
      if(gapCount) parts.push(nf.format(gapCount)+' شکاف بین نقاط');
      if(tailGap>GAP_WARN_MS) parts.push('آخرین داده '+formatCoverage(tailGap/3600e3)+' قبل');
      parts.push('بزرگ‌ترین '+formatCoverage(g/3600e3));
      els.chartGap.textContent=parts.join(' • ');
      els.chartGap.className='warn';
    }else{
      els.chartGap.textContent=mode==='daily'?'کندل روزانه':'بدون شکاف بزرگ';
      els.chartGap.className='';
    }

    chartRender={arr,start,end,pad,W,H,min,max,x,y,mode,color,displayValue};
    if(chartHoverIndex!=null && chartHoverIndex>=arr.length) chartHoverIndex=null;
    drawChartHover(ctx);
  }

  function drawChartHover(ctx){
    if(!chartRender || chartHoverIndex==null) {
      if(els.chartTooltip) els.chartTooltip.hidden=true;
      return;
    }
    const {arr,x,y,pad,H,color,displayValue}=chartRender;
    const p=arr[chartHoverIndex];
    if(!p) return;
    const px=x(p.ts),py=y(p.v);
    ctx.save();
    ctx.setLineDash([4,4]);
    ctx.strokeStyle='rgba(255,255,255,.42)';
    ctx.lineWidth=1;
    ctx.beginPath();ctx.moveTo(px,pad.t);ctx.lineTo(px,H-pad.b);ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();ctx.arc(px,py,5,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    ctx.restore();

    if(els.chartTooltip){
      els.chartTooltip.hidden=false;
      els.chartTooltip.innerHTML='<strong>'+displayValue(p.v)+'</strong><span>'+dtf.format(new Date(p.ts))+'</span>';
      const left=Math.max(8,Math.min(chartRender.W-142,px-65));
      const top=Math.max(8,Math.min(H-66,py-58));
      els.chartTooltip.style.left=left+'px';
      els.chartTooltip.style.top=top+'px';
    }
  }

  function chartPointer(e){
    if(!chartRender?.arr?.length) return;
    const rect=els.marketChart.getBoundingClientRect();
    const px=Math.max(chartRender.pad.l,Math.min(chartRender.W-chartRender.pad.r,e.clientX-rect.left));
    const target=chartRender.start+(px-chartRender.pad.l)/(chartRender.W-chartRender.pad.l-chartRender.pad.r)*(chartRender.end-chartRender.start);
    let best=0,dist=Infinity;
    chartRender.arr.forEach((p,i)=>{
      const d=Math.abs(p.ts-target);
      if(d<dist){dist=d;best=i;}
    });
    chartHoverIndex=best;
    drawMarketChart();
  }

  function clearChartHover(delay=0){
    clearTimeout(chartHoverTimer);
    chartHoverTimer=setTimeout(()=>{
      chartHoverIndex=null;
      if(els.chartTooltip) els.chartTooltip.hidden=true;
      drawMarketChart();
    },delay);
  }

  function drawSpark(canvas,arr,asset){
    const {ctx,W,H}=prepareCanvas(canvas);ctx.clearRect(0,0,W,H);
    if(arr.length<2) return;
    const vals=arr.map(p=>p.v),mn=Math.min(...vals),mx=Math.max(...vals),span=Math.max(1,mx-mn);
    const x=i=>i*(W/(arr.length-1)),y=v=>H-6-(v-(mn-span*.1))*(H-12)/(span*1.2);
    const color=asset==='gold'?'#f6c453':'#6bb6ff';
    ctx.beginPath();arr.forEach((p,i)=>i?ctx.lineTo(x(i),y(p.v)):ctx.moveTo(x(i),y(p.v)));
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
  }

  function selectedCalcPrice(){
    if(state.calculator.reference==='manual') return {price:window.KarenCalc.parseEstimateInput(els.calcManualPrice.value),label:'قیمت دستی',source:'manual'};
    return {price:marketConsensusPrice(),label:'اجماع بازار',source:'market',referenceAt:snapshotTs(),fallback:false};
  }

  function currentCalcFee(){
    const value=state.calculator.direction==='buy'?state.calculator.buyFeePct:state.calculator.sellFeePct;
    return value==null?NaN:Number(value);
  }

  function formatCalcResult(value,unit){
    return unit==='gold'?grams(value)+' گرم':money(value)+' تومان';
  }

  function renderCalculator(){
    const c=state.calculator;
    els.calcBuy.classList.toggle('active',c.direction==='buy');
    els.calcSell.classList.toggle('active',c.direction==='sell');
    els.calcBuy.setAttribute('aria-pressed',String(c.direction==='buy'));
    els.calcSell.setAttribute('aria-pressed',String(c.direction==='sell'));
    els.calcReference.value=c.reference;
    els.calcManualPriceLabel.hidden=c.reference!=='manual';
    const fee=currentCalcFee();
    if(document.activeElement!==els.calcFee) els.calcFee.value=feeText(fee);

    const selected=selectedCalcPrice();
    const marketAge=ageLabel(snapshotTs());
    els.calcReferenceNote.textContent=selected.source==='manual'
      ? 'قیمت دستی فقط در این ماشین‌حساب استفاده می‌شود و نرخ بازار را تغییر نمی‌دهد.'
      : snapshotTs()? 'مرجع: اجماع بازار • آخرین نمونه '+marketAge+' پیش' : 'مرجع: اجماع بازار • هنوز نرخی دریافت نشده است.';
    els.calcReferenceNote.className='form-hint';

    const inputType=c.lastInput==='gold'?'gold':'toman';
    const sourceField=inputType==='gold'?els.calcGold:els.calcToman;
    const dependentField=inputType==='gold'?els.calcToman:els.calcGold;
    const inputValue=window.KarenCalc.parseEstimateInput(sourceField.value);
    const invalidAmount=inputValue===null||inputValue<=0||(inputType==='toman'&&!Number.isSafeInteger(inputValue));
    const invalidPrice=!(selected.price>0)||(selected.source==='manual'&&!Number.isSafeInteger(selected.price));
    const invalidFee=!Number.isFinite(fee)||fee<0||fee>100||(c.direction==='sell'&&fee===100);
    const rawReference=new Date(selected.referenceAt||0);
    const referenceAt=rawReference.getTime()>0?rawReference.toISOString():null;
    const inputs={direction:c.direction,inputType,inputValue,price:selected.price,feePct:fee,source:selected.source,at:new Date().toISOString(),referenceAt};
    const valid=!invalidAmount&&!invalidPrice&&!invalidFee;
    currentEstimate=valid?window.KarenCalc.invoiceLine(inputs):null;
    const result=currentEstimate?window.KarenCalc.calculate(inputs):null;
    els.estimateAdd.disabled=!currentEstimate||estimateRows.length>=ESTIMATE_LIMIT;
    els.calcError.textContent=invalidPrice
      ? (selected.source==='manual'?'قیمت دستی را به شکل عدد صحیح مثبت (تومان) وارد کنید.':'قیمت بازار در دسترس نیست؛ می‌توانید قیمت دستی وارد کنید.')
      : invalidFee?'کارمزد را از صفر تا ۱۰۰ وارد کنید؛ برای فروش باید کمتر از ۱۰۰٪ باشد.'
      : invalidAmount?'وزن مثبت یا مبلغ صحیح و مثبت وارد کنید.'
      : !result?'این عددها خارج از محدودهٔ قابل محاسبه‌اند.':'';
    sourceField.setAttribute('aria-invalid',String(invalidAmount));
    dependentField.removeAttribute('aria-invalid');
    els.calcFee.setAttribute('aria-invalid',String(invalidFee));
    els.calcManualPrice.setAttribute('aria-invalid',String(selected.source==='manual'&&invalidPrice));
    if(document.activeElement!==dependentField){
      dependentField.value=result
        ?(inputType==='toman'?gf.format(result.finalResult):nf.format(currentEstimate.finalToman))
        :'';
    }

    const side=transactionLabels[c.direction];
    els.invoiceDirection.textContent=side.direction;
    els.invoiceFeeLabel.textContent='مبلغ کارمزد ('+side.feeAction+')';
    els.invoiceFinalLabel.textContent=inputType==='gold'?side.finalAmount:side.finalWeight;
    els.invoiceReference.textContent=selected.price?money(selected.price)+' تومان • '+selected.label:'—';
    els.invoiceInput.textContent=result
      ? (inputType==='toman'?money(result.inputValue)+' تومان':grams(result.inputValue)+' گرم')
      : '—';
    els.invoiceGross.textContent=result?formatCalcResult(result.grossResult,result.grossResultUnit):'—';
    els.invoiceFeePct.textContent=Number.isFinite(fee)?pct(fee):'—';
    els.invoiceFeeAmount.textContent=result?nf.format(currentEstimate.feeToman)+' تومان':'—';
    els.invoiceFinal.textContent=result?formatCalcResult(result.finalResult,result.finalResultUnit):'—';
    els.invoiceTimestamp.textContent=referenceAt?dtf.format(rawReference):'—';
    els.invoiceSourceCount.textContent=selected.source==='manual'?'—':nf.format(latest?.source_counts?.gold ?? sourceNumbers('gold').length);
    els.invoiceSpread.textContent=selected.source==='manual'?'—':pct(latest?.spread?.gold_pct);
    els.invoiceQuality.textContent=selected.source==='manual'?'—':qualityLabel(latest?.quality?.gold);
  }

  function renderAll(){
    renderOverview();
    renderSources();
    drawMarketChart();
    renderCalculator();
  }

  els.refreshMarket.addEventListener('click',()=>refreshMarket({includeHistory:true,includeLong:true}));
  document.querySelectorAll('.asset-btn').forEach(btn=>btn.addEventListener('click',()=>{
    document.querySelectorAll('.asset-btn').forEach(b=>b.classList.toggle('active',b===btn));
    chartAsset=btn.dataset.asset;
    chartHoverIndex=null;
    drawMarketChart();
  }));
  document.querySelectorAll('.range-btn').forEach(btn=>btn.addEventListener('click',()=>{
    if(btn.disabled) return;
    document.querySelectorAll('.range-btn').forEach(b=>b.classList.toggle('active',b===btn));
    chartHours=Number(btn.dataset.hours);
    chartHoverIndex=null;
    drawMarketChart();
  }));

  els.marketChart.addEventListener('pointerdown',e=>{
    clearTimeout(chartHoverTimer);
    try{els.marketChart.setPointerCapture(e.pointerId);}catch{}
    chartPointer(e);
  });
  els.marketChart.addEventListener('pointermove',e=>{
    if(e.pointerType==='mouse' || e.buttons) chartPointer(e);
  });
  els.marketChart.addEventListener('pointerup',()=>clearChartHover(1800));
  els.marketChart.addEventListener('pointercancel',()=>clearChartHover(0));
  els.marketChart.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')clearChartHover(0);});

  function setCalcDirection(direction){
    state.calculator.direction=direction;
    els.calcFee.value=feeText(currentCalcFee());
    renderCalculator();
  }
  els.calcBuy.addEventListener('click',()=>setCalcDirection('buy'));
  els.calcSell.addEventListener('click',()=>setCalcDirection('sell'));
  els.calcReference.addEventListener('change',()=>{
    state.calculator.reference=els.calcReference.value==='manual'?els.calcReference.value:'market';
    renderCalculator();
  });
  els.calcFee.addEventListener('input',()=>{
    const v=window.KarenCalc.parseEstimateInput(els.calcFee.value);
    if(state.calculator.direction==='buy') state.calculator.buyFeePct=v;
    else state.calculator.sellFeePct=v;
    renderCalculator();
  });
  els.calcManualPrice.addEventListener('input',()=>{
    state.calculator.manualPrice=window.KarenCalc.parseEstimateInput(els.calcManualPrice.value);
    renderCalculator();
  });
  els.calcToman.addEventListener('input',()=>{
    state.calculator.lastInput='toman';
    state.calculator.toman=window.KarenCalc.parseEstimateInput(els.calcToman.value);
    renderCalculator();
  });
  els.calcGold.addEventListener('input',()=>{
    state.calculator.lastInput='gold';
    state.calculator.gold=window.KarenCalc.parseEstimateInput(els.calcGold.value);
    renderCalculator();
  });

  function feeText(fee){return Number.isFinite(fee)?String(fee):'';}
  const sourceLabel={manual:'دستی',market:'اجماع بازار'};
  const transactionLabels={
    buy:{direction:'خرید',feeAction:'افزوده',finalAmount:'مبلغ پرداختی',finalWeight:'وزن دریافتی',totalFee:'جمع کارمزد افزوده (تومان)',totalAmount:'جمع پرداختی خرید (تومان)'},
    sell:{direction:'فروش',feeAction:'کسرشده',finalAmount:'مبلغ دریافتی',finalWeight:'وزن فروخته‌شده',totalFee:'جمع کارمزد کسرشده (تومان)',totalAmount:'جمع دریافتی فروش (تومان)'}
  };
  const weightLabel=v=>gf.format(v);
  const linePriceLabel=v=>nf.format(v);
  const groupRowsLabel=total=>'ردیف‌های این جمع: '+total.rowNumbers.map(n=>nf.format(n)).join('، ');
  const sumFields=[
    ['gold','وزن کل (گرم)',weightLabel],
    ['baseToman','جمع بهای طلا (تومان)',nf.format],
    ['feeToman','totalFee',nf.format],
    ['finalToman','totalAmount',nf.format],
    ['averagePrice','میانگین وزنی قیمت هر گرم، پیش از کارمزد (تومان)',nf.format],
    ['effectivePrice','قیمت مؤثر هر گرم، پس از کارمزد (تومان)',nf.format]
  ];

  function estimateCell(tag,text,className){
    const el=document.createElement(tag);
    el.textContent=text;
    if(className) el.className=className;
    return el;
  }

  function renderEstimate(){
    const hasRows=estimateRows.length>0;
    els.estimateEmpty.hidden=hasRows;
    els.estimateTableWrap.hidden=!hasRows;
    els.estimatePrint.disabled=!hasRows;
    els.estimateMarkdown.disabled=!hasRows;
    els.estimateAdd.disabled=!currentEstimate||estimateRows.length>=ESTIMATE_LIMIT;
    els.estimateRows.replaceChildren();
    els.estimateTotals.replaceChildren();
    estimateRows.forEach((line,index)=>{
      const tr=document.createElement('tr');
      const side=transactionLabels[line.direction];
      const reference=estimateCell('td',side.direction+' · '+sourceLabel[line.source]);
      reference.append(estimateCell('small','ثبت: '+dtf.format(new Date(line.at))));
      if(line.referenceAt) reference.append(estimateCell('small','مرجع: '+dtf.format(new Date(line.referenceAt))));
      const fee=estimateCell('td',nf.format(line.feeToman));
      fee.append(estimateCell('small',pct(line.feePct)+' · '+side.feeAction));
      const amount=estimateCell('td',nf.format(line.finalToman),'estimate-final');
      amount.append(estimateCell('small',side.finalAmount));
      tr.append(estimateCell('td',nf.format(index+1)),reference,estimateCell('td',weightLabel(line.gold)),
        estimateCell('td',linePriceLabel(line.price)),estimateCell('td',nf.format(line.baseToman)),fee,
        amount);
      const action=estimateCell('td','','estimate-remove');
      const button=estimateCell('button','حذف','soft-btn');button.type='button';button.dataset.row=String(index);
      button.setAttribute('aria-label','حذف ردیف '+nf.format(index+1));
      action.append(button);tr.append(action);els.estimateRows.append(tr);
    });
    const totals=window.KarenCalc.invoiceTotals(estimateRows)||{};
    for(const [side,total] of Object.entries(totals)){
      const section=document.createElement('section');
      section.append(estimateCell('h4','جمع '+transactionLabels[side].direction+' · '+nf.format(total.count)+' ردیف'),
        estimateCell('p',groupRowsLabel(total),'estimate-group-rows'));
      const list=document.createElement('dl');
      for(const [key,label,format] of sumFields) list.append(estimateCell('dt',transactionLabels[side][label]||label),estimateCell('dd',format(total[key])));
      section.append(list);els.estimateTotals.append(section);
    }
  }

  function saveEstimate(rows,success){
    estimateRows=rows;
    renderEstimate();
    els.estimateStatus.textContent=success;
  }

  els.estimateAdd.addEventListener('click',()=>{
    renderCalculator();
    if(!currentEstimate||estimateRows.length>=ESTIMATE_LIMIT) return;
    const rows=[...estimateRows,currentEstimate];
    if(!window.KarenCalc.invoiceTotals(rows)){
      els.estimateStatus.textContent='جمع این برگه خارج از محدودهٔ محاسبه است.';return;
    }
    saveEstimate(rows,rows.length===ESTIMATE_LIMIT?'ردیف اضافه شد؛ سقف ۱۰۰ ردیف تکمیل شد.':'ردیف به پیش‌فاکتور اضافه شد.');
  });
  els.estimateRows.addEventListener('click',event=>{
    const button=event.target.closest('button[data-row]');
    if(!button) return;
    const index=Number(button.dataset.row);
    saveEstimate(estimateRows.filter((_,i)=>i!==index),'ردیف حذف شد.');
    const remaining=els.estimateRows.querySelectorAll('button[data-row]');
    (remaining[Math.min(index,remaining.length-1)]||els.estimateAdd).focus();
  });
  els.estimatePrint.addEventListener('click',()=>{
    if(estimateRows.length) window.print();
  });
  els.estimateMarkdown.addEventListener('click',()=>{
    if(!estimateRows.length) return;
    const lines=[
      '# کارن فیوز | پیش‌فاکتور طلا',
      '',
      'طلای ۱۸ عیار · مبلغ‌ها به تومان · برگهٔ تخمینی، نه فاکتور رسمی.',
      'در خرید، کارمزد به بهای طلا اضافه می‌شود؛ در فروش، از بهای طلا کم می‌شود. جمع خرید و فروش جداست.',
      '',
      '| ردیف | نوع | مرجع | زمان مرجع | زمان ثبت | وزن (گرم) | قیمت واحد | بهای طلا | کارمزد٪ | مبلغ و اثر کارمزد | پرداختی یا دریافتی |',
      '|---:|---|---|---|---|---:|---:|---:|---:|---:|---:|',
      ...estimateRows.map((row,i)=>'| '+[nf.format(i+1),transactionLabels[row.direction].direction,sourceLabel[row.source],row.referenceAt?dtf.format(new Date(row.referenceAt)):'—',dtf.format(new Date(row.at)),weightLabel(row.gold),linePriceLabel(row.price),nf.format(row.baseToman),pct(row.feePct),nf.format(row.feeToman)+' ('+transactionLabels[row.direction].feeAction+')',nf.format(row.finalToman)+' ('+transactionLabels[row.direction].finalAmount+')'].join(' | ')+' |')
    ];
    for(const [side,total] of Object.entries(window.KarenCalc.invoiceTotals(estimateRows)||{})){
      lines.push('', '## جمع '+transactionLabels[side].direction,groupRowsLabel(total),...sumFields.map(([k,label,format])=>'- '+(transactionLabels[side][label]||label)+': '+format(total[k])));
    }
    download('karen-fuse-estimate-'+new Date().toISOString().slice(0,10)+'.md',lines.join('\n')+'\n','text/markdown;charset=utf-8');
  });

  function download(name,text,type){
    const b=new Blob([text],{type}),a=document.createElement('a');
    a.href=URL.createObjectURL(b);a.download=name;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function updateNet(){
    els.netStatus.textContent=navigator.onLine?'آنلاین':'آفلاین';
    els.netStatus.classList.toggle('neg',!navigator.onLine);
  }
  window.addEventListener('online',()=>{updateNet();refreshMarket({includeHistory:true,includeLong:true});});
  window.addEventListener('offline',updateNet);
  window.addEventListener('resize',()=>{
    drawMarketChart();drawSpark(els.goldSpark,recentPoints('gold',1),'gold');
  });

  function hydrate(){
    const c=state.calculator;
    els.calcToman.value=Number.isFinite(c.toman)?String(c.toman):'';
    els.calcGold.value=Number.isFinite(c.gold)?String(c.gold):'';
    els.calcManualPrice.value=Number.isFinite(c.manualPrice)?String(c.manualPrice):'';
    els.calcFee.value=feeText(currentCalcFee());
    els.calcReference.value=c.reference||'market';
  }

  hydrate();
  renderEstimate();
  updateNet();
  renderAll();
  refreshMarket({includeHistory:true,includeLong:true});
  setInterval(()=>refreshMarket({includeHistory:false,includeLong:false}),LATEST_POLL_MS);
  setInterval(()=>refreshMarket({includeHistory:true,includeLong:false}),HISTORY_POLL_MS);
  setInterval(()=>refreshMarket({includeHistory:false,includeLong:true}),LONG_HISTORY_POLL_MS);
  setInterval(()=>{
    if(snapshotTs()){
      els.dataAge.textContent=ageLabel(snapshotTs())+' پیش';
      updateFuse(snapshotTs());
      if(chartHours<=72) drawMarketChart();
    }
  },10_000);

  if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
