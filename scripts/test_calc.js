const assert=require('assert');
const {calculate}=require('../calc.js');

function close(a,b,tol=1e-8){ assert(Math.abs(a-b)<=tol, String(a)+' != '+String(b)); }

const p=25_000_000;

const buyBudget=calculate({direction:'buy',inputType:'toman',inputValue:50_000_000,price:p,feePct:0.5});
close(buyBudget.finalResult,50_000_000/(p*1.005));
close(buyBudget.feeAmount,50_000_000-(50_000_000/1.005),1e-6);

const buyGold=calculate({direction:'buy',inputType:'gold',inputValue:3,price:p,feePct:0.5});
close(buyGold.finalResult,75_375_000);
close(buyGold.feeAmount,375_000);

const sellGold=calculate({direction:'sell',inputType:'gold',inputValue:3,price:p,feePct:0.5});
close(sellGold.finalResult,74_625_000);
close(sellGold.feeAmount,375_000);

const sellTarget=calculate({direction:'sell',inputType:'toman',inputValue:50_000_000,price:p,feePct:0.5});
close(sellTarget.finalResult,(50_000_000/0.995)/p);

assert.strictEqual(calculate({direction:'buy',inputType:'gold',inputValue:0,price:p,feePct:0.5}),null);
console.log('calculator-test: ok');


const now=Date.parse('2026-10-03T18:00:00Z');


const {parseEstimateInput,invoiceLine,invoiceTotals}=require('../calc.js');
assert.strictEqual(parseEstimateInput(' ۲۵٬۰۰۰٬۰۰۰ '),25_000_000);
assert.strictEqual(parseEstimateInput('٥٫٢٥'),5.25);
assert.strictEqual(parseEstimateInput('۰'),0);
for(const invalid of ['', 'abc','1e5','1,00','-1','Infinity','۹۰۰۷۱۹۹۲۵۴۷۴۰۹۹۲']) assert.strictEqual(parseEstimateInput(invalid),null);

const line=opts=>invoiceLine({at:'2026-12-09T08:00:00Z',source:'manual',...opts});
const buy1=line({direction:'buy',inputType:'gold',inputValue:5,price:25e6,feePct:20});
assert.deepStrictEqual([buy1.gold,buy1.baseToman,buy1.feeToman,buy1.finalToman],[5,125e6,25e6,150e6]);
const buy2=line({direction:'buy',inputType:'gold',inputValue:2,price:30e6,feePct:1});
const sell1=line({direction:'sell',inputType:'gold',inputValue:2,price:30e6,feePct:1});
assert.strictEqual(sell1.finalToman,59_400_000);
const buyInverse=line({direction:'buy',inputType:'toman',inputValue:150e6,price:25e6,feePct:20});
const sellInverse=line({direction:'sell',inputType:'toman',inputValue:59_400_000,price:30e6,feePct:1});
assert.deepStrictEqual([buyInverse.gold,buyInverse.finalToman,sellInverse.gold,sellInverse.finalToman],[5,150e6,2,59_400_000]);
const totals=invoiceTotals([buy1,buy2,sell1]);
assert.strictEqual(totals.buy.count,2);
assert.deepStrictEqual(totals.buy.rowNumbers,[1,2]);
assert.deepStrictEqual(totals.sell.rowNumbers,[3]);
const interleaved=invoiceTotals([buy1,sell1,buy2]);
assert.deepStrictEqual(interleaved.buy.rowNumbers,[1,3]);
assert.deepStrictEqual(interleaved.sell.rowNumbers,[2]);
assert.strictEqual(interleaved.buy.finalToman,totals.buy.finalToman);
assert.strictEqual(interleaved.sell.finalToman,totals.sell.finalToman);
assert.deepStrictEqual(invoiceTotals([sell1,buy2]).buy.rowNumbers,[2]);
assert.strictEqual(totals.buy.finalToman,210_600_000);
assert.strictEqual(totals.buy.averagePrice,185e6/7);
assert.strictEqual(totals.buy.effectivePrice,210_600_000/7);
assert.strictEqual(totals.sell.finalToman,59_400_000);
assert.strictEqual(invoiceLine({...buy1,finalToman:1}).finalToman,150e6);
assert.strictEqual(line({...sell1,feePct:100}),null);
assert.strictEqual(line({...buy1,feePct:null}),null);
assert.strictEqual(line({...buy1,inputValue:Number.MAX_SAFE_INTEGER}),null);
assert.strictEqual(invoiceLine({...buy1,at:'garbage'}),null);
assert.strictEqual(invoiceTotals([buy1,{...buy1,finalToman:Number.MAX_SAFE_INTEGER}]),null);
console.log('invoice-test: ok');

const purchaseExample=line({direction:'buy',inputType:'gold',inputValue:2,price:30e6,feePct:0.5});
const saleExample=line({direction:'sell',inputType:'gold',inputValue:2,price:30e6,feePct:0.5});
assert.deepStrictEqual([purchaseExample.baseToman,purchaseExample.feeToman,purchaseExample.finalToman],[60e6,300_000,60_300_000]);
assert.deepStrictEqual([saleExample.baseToman,saleExample.feeToman,saleExample.finalToman],[60e6,300_000,59_700_000]);
console.log('invoice-buy-sell-example: ok');
