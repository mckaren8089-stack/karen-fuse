'use strict';
const assert = require('node:assert/strict');
const { decimal, parseRow, calcRow, calculate, weightForBudget, marketQuote } = require('../invoice.js');
const r = parseRow({ grams:'۲', price:'۳۰٬۰۰۰٬۰۰۰', fee:'۰٫۵', item:'قلم اول' }).row;
assert.deepEqual(calcRow(r,'buy'),{base:60_000_000n,fee:300_000n,final:60_300_000n});
assert.deepEqual(calcRow(r,'sell'),{base:60_000_000n,fee:300_000n,final:59_700_000n});
const r2 = parseRow({grams:'٥٫٢',price:'25000000',fee:'٢٠',item:'قلم دوم'}).row;
assert.deepEqual(calculate([r,r2],'buy'),{grams:7_200_000n,base:190_000_000n,fee:26_300_000n,final:216_300_000n});
assert.equal(calculate([r,r2],'sell').final,163_700_000n);
assert.equal(decimal('۰','fee'),0n);
for(const [key,bad] of [['grams','1.0000001'],['price','300,00'],['price','1.1'],['fee','100.0001'],['fee','-1'],['price','1e6'],['grams','0x1'],['fee','']]) assert.equal(decimal(bad,key),null);
const r3 = parseRow({grams:'۱٫۵',price:'۱',fee:'۵۰'}).row;
assert.deepEqual(calcRow(r3,'buy'),{base:2n,fee:1n,final:3n});
assert.equal(parseRow({grams:'0.01',price:'1',fee:'0'}).error,'بهای طلا (کمتر از یک تومان)');
assert.equal(calcRow(parseRow({grams:'1000000',price:'1000000000000',fee:'0'}).row,'buy').final,1_000_000_000_000_000_000n);
console.log('invoice-test: ok');

const price=30_000_000n, budget=30_000_000n;
for (const fee of [0n,5000n,200000n]) for(const side of ['buy','sell']){
 const grams=weightForBudget(budget,price,fee,side);
 const result=calcRow({grams,price,fee},side);
 assert(result.final<=budget);
 assert(calcRow({grams:grams+1n,price,fee},side).final>budget);
}
assert.equal(weightForBudget(budget,price,1000000n,'sell'),null);
assert.equal(weightForBudget(1n,price,0n,'buy'),null);
const ts=Date.now(), snapshot={snapshot_ts:new Date(ts).toISOString(),consensus:{gold18_toman:30000000},source_counts:{gold:3},quality:{gold:{level:'high',source_count:3,spread_pct:0.8}},spread:{gold_pct:0.8}};
assert.deepEqual(marketQuote(snapshot,ts),{price:'30000000',timestamp:ts,count:3});
assert.equal(marketQuote({...snapshot,source_counts:{gold:1}},ts),null);
assert.equal(marketQuote(snapshot,ts+900001),null);
assert.equal(marketQuote(snapshot,ts-60001),null);
assert.equal(marketQuote({...snapshot,consensus:{gold18_toman:0}},ts),null);
assert.equal(marketQuote(null,ts),null);
console.log('budget and public consensus gates: ok');

assert.equal(marketQuote({...snapshot,quality:{gold:{level:'low',source_count:3,spread_pct:20}},spread:{gold_pct:20}},ts),null);
assert.equal(marketQuote({...snapshot,quality:undefined},ts),null);
assert.equal(marketQuote({...snapshot,quality:{gold:{level:'medium',source_count:2,spread_pct:1}},spread:{gold_pct:1}},ts),null);
assert.equal(marketQuote({...snapshot,spread:{gold_pct:20}},ts),null);
console.log('quality and spread regression gates: ok');
