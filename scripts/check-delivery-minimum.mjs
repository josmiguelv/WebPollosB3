import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const code=fs.readFileSync('client/src/lib/storefront/delivery-minimum.ts','utf8');
const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {minimumWebDeliveryFee:f}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
for(const rate of [0,2,2.5,3,4.75]){
 for(const km of [0,0.1,0.5,0.99,1,1.5,2]){
  const fee=Math.round(km*rate*100)/100;
  assert.equal(f(fee,'delivery',km,'PER_KM',rate),Math.round(Math.max(1,km)*rate*100)/100);
 }
}
assert.equal(f(1,'delivery',0.5,'FIXED',3),1);
assert.equal(f(0,'pickup',null,'PER_KM',3),0);
assert.equal(f(4,'delivery',0.5,'PER_KM',3),4);
assert.throws(()=>f(1,'delivery',null,'PER_KM',2));
assert.throws(()=>f(1,'delivery',0.5,'PER_KM',undefined));
assert.throws(()=>f(1,'delivery',-1,'PER_KM',2));
for(const path of ['web-checkout-validation.ts','web-reservations-client.ts']){
 const s=fs.readFileSync('client/src/lib/storefront/'+path,'utf8');
 assert.ok(s.includes('deliveryFeePen:')&&s.includes('minimumWebDeliveryFee(')&&s.includes('store.deliveryRatePerKmPen'));
}
console.log('PASS: web minimum 1 km, dynamic published rates, fixed/pickup unchanged');
