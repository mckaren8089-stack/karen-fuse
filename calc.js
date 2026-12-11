(function(root,factory){
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  if(root) root.KarenCalc=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  function finitePositive(v){
    const n=Number(v);
    return Number.isFinite(n) && n>0 ? n : null;
  }

  function feeRate(feePct){
    const n=Number(feePct);
    if(!Number.isFinite(n) || n<0 || n>100) return null;
    return n/100;
  }

  function calculate({direction,inputType,inputValue,price,feePct}){
    const side=direction==='sell'?'sell':'buy';
    const mode=inputType==='gold'?'gold':'toman';
    const value=finitePositive(inputValue);
    const p=finitePositive(price);
    const fee=feeRate(feePct);
    if(!value || !p || fee===null || (side==='sell' && fee>=1)) return null;

    if(side==='buy' && mode==='toman'){
      const totalToman=value;
      const commodityToman=totalToman/(1+fee);
      const feeAmount=totalToman-commodityToman;
      const finalGold=commodityToman/p;
      return {
        direction:side,inputType:mode,referencePrice:p,inputValue:value,
        grossResult:value/p, grossResultUnit:'gold',
        feePct:fee*100, feeAmount,
        finalResult:finalGold, finalResultUnit:'gold',
        commodityToman,totalToman
      };
    }

    if(side==='buy' && mode==='gold'){
      const gold=value;
      const grossToman=gold*p;
      const feeAmount=grossToman*fee;
      const totalToman=grossToman+feeAmount;
      return {
        direction:side,inputType:mode,referencePrice:p,inputValue:value,
        grossResult:grossToman, grossResultUnit:'toman',
        feePct:fee*100, feeAmount,
        finalResult:totalToman, finalResultUnit:'toman',
        commodityToman:grossToman,totalToman,gold
      };
    }

    if(side==='sell' && mode==='gold'){
      const gold=value;
      const grossToman=gold*p;
      const feeAmount=grossToman*fee;
      const netToman=grossToman-feeAmount;
      return {
        direction:side,inputType:mode,referencePrice:p,inputValue:value,
        grossResult:grossToman, grossResultUnit:'toman',
        feePct:fee*100, feeAmount,
        finalResult:netToman, finalResultUnit:'toman',
        grossToman,netToman,gold
      };
    }

    const targetNetToman=value;
    const grossToman=targetNetToman/(1-fee);
    const feeAmount=grossToman-targetNetToman;
    const gold=grossToman/p;
    return {
      direction:side,inputType:mode,referencePrice:p,inputValue:value,
      grossResult:gold, grossResultUnit:'gold',
      feePct:fee*100, feeAmount,
      finalResult:gold, finalResultUnit:'gold',
      grossToman,targetNetToman,gold
    };
  }

  function parseEstimateInput(raw){
    const value=String(raw??'').trim()
      .replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/٫/g,'.');
    if(!/^(?:[0-9]+|[0-9]{1,3}(?:[٬,][0-9]{3})+)(?:\.[0-9]+)?$/.test(value)) return null;
    const parsed=Number(value.replace(/[٬,]/g,''));
    return Number.isFinite(parsed) && parsed<=Number.MAX_SAFE_INTEGER?parsed:null;
  }

  // Rebuild a frozen line from its inputs, never trust saved subtotals.
  function invoiceLine(input){
    if(!input || !['buy','sell'].includes(input.direction) ||
      !['gold','toman'].includes(input.inputType) ||
      !['manual','market'].includes(input.source) ||
      !Number.isFinite(input.feePct) || !Number.isFinite(input.inputValue) ||
      !Number.isFinite(input.price)) return null;
    const r=calculate(input);
    if(!r) return null;
    const gold=r.direction==='buy'&&r.inputType==='toman'?r.finalResult:r.gold;
    const baseToman=Math.round(r.commodityToman??r.grossToman);
    const finalToman=Math.round(r.totalToman??r.netToman??r.targetNetToman);
    const feeToman=Math.abs(finalToman-baseToman);
    if(!Number.isFinite(gold)||gold<=0||!Number.isSafeInteger(baseToman)||
      !Number.isSafeInteger(finalToman)||baseToman<=0||finalToman<=0) return null;
    const at=typeof input.at==='string'&&Number.isFinite(Date.parse(input.at))?input.at:null;
    const referenceAt=typeof input.referenceAt==='string'&&Number.isFinite(Date.parse(input.referenceAt))?input.referenceAt:null;
    if(!at) return null;
    return {
      direction:r.direction,inputType:r.inputType,inputValue:r.inputValue,price:r.referencePrice,
      feePct:input.feePct,source:input.source,at,referenceAt,gold,baseToman,feeToman,finalToman
    };
  }

  function invoiceTotals(lines){
    const totals={};
    for(const direction of ['buy','sell']){
      const rowNumbers=[];
      const rows=lines.filter((row,index)=>{
        if(row.direction!==direction) return false;
        rowNumbers.push(index+1);
        return true;
      });
      if(!rows.length) continue;
      const t=rows.reduce((sum,line)=>({
        gold:sum.gold+line.gold,baseToman:sum.baseToman+line.baseToman,
        feeToman:sum.feeToman+line.feeToman,finalToman:sum.finalToman+line.finalToman
      }),{gold:0,baseToman:0,feeToman:0,finalToman:0});
      if(!Number.isFinite(t.gold)||['baseToman','feeToman','finalToman'].some(k=>!Number.isSafeInteger(t[k]))) return null;
      totals[direction]={...t,averagePrice:t.baseToman/t.gold,effectivePrice:t.finalToman/t.gold,count:rows.length,rowNumbers};
    }
    return totals;
  }

  return {calculate,parseEstimateInput,invoiceLine,invoiceTotals};
});
