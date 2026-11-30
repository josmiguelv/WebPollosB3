/** Offline integration contract test: NO external requests or live transactions. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {webcrypto} from 'node:crypto';

const file='client/src/lib/storefront/web-guest-order.ts';
const raw=fs.readFileSync(file,'utf8');
const compiled=ts.transpileModule(raw,{fileName:file,
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const source=compiled.outputText.replaceAll('import.meta','({env:{DEV:true,VITE_B3_WEB_ORDER_ENABLED:"true"}})');
const original={fetch:globalThis.fetch,sessionStorage:globalThis.sessionStorage,window:globalThis.window,
  crypto:globalThis.crypto};
const storage=new Map();
globalThis.sessionStorage={getItem:key=>storage.get(key)??null,
  setItem:(key,value)=>storage.set(key,String(value)),
  removeItem:key=>storage.delete(key)};
globalThis.window=globalThis;
if(!globalThis.crypto)globalThis.crypto=webcrypto;
const module={exports:{}};
new Function('require','module','exports',source)(
  specifier=>specifier.includes('api-base')?{getB3MobileApiBase:()=>'https://integrador.integra-b2g.com/api/v1/mobile'}:
    specifier.includes('mobile-config-adapter')?{POLLOS_B3_APP_ID:'com.integrab2g.pollosb3'}:{},
  module,module.exports);
const e=module.exports;
const APP='com.integrab2g.pollosb3';
const STORE='351f799f-2f7b-4a68-85aa-1811fb47d787';
const PRODUCT='fb971353-abc9-4d4c-989b-288593eafade';
const firstId='cb28da2e-487e-4aa7-9b48-aecb85e0ff01';
const secondId='cb28da2e-487e-4aa7-9b48-aecb85e0ff02';
const agent1='ba28da2e-487e-4aa7-9b48-aecb85e0ff01';
const agent2='ba28da2e-487e-4aa7-9b48-aecb85e0ff02';
const data={revision:17,orderAcceptance:{enabled:true,minutes:2},paymentTimeEnabled:true,paymentWaitMinutes:10,
  products:[{id:PRODUCT,name:'1/2 pollo + papas',available:true,variants:[{price:20}]}],
  stores:[{id:STORE,name:'Nogales',available:true,open:true,pickupEnabled:true,deliveryEnabled:true,
    consultOrderAvailability:true,paymentMethods:{pickup:['cash'],delivery:['cash']}}]};
const cart=[{key:'cart-1',productId:PRODUCT,name:'1/2 pollo + papas',unit:20,qty:2,variant:'regular',extras:[]}];
const person={firstName:'Ana',lastName:'Prueba',phone:'999888777',email:'',note:''};
const pickup={mode:'pickup',storeId:STORE,address:'',district:'',reference:''};
const delivery={mode:'delivery',storeId:'',address:'Calle de Prueba 120',district:'Santa Anita',
  reference:'',coordinates:{latitude:-12.0587,longitude:-76.9754}};
const requests=[];let selectedId=firstId;let orderCount=0;let acceptCount=0;let createAckLost=false;
const reply=(status,data)=>({status,async json(){return data}});
globalThis.fetch=async(url,options)=>{
  const u=String(url),method=options.method;
  const body=method==='POST'&&options.body?JSON.parse(options.body):null;
  requests.push({url:u,method,headers:options.headers,body});
  if(u.endsWith('/fulfillment/resolve')){
    assert.equal(body.appId,APP);
    if(body.mode==='delivery'){
      assert.equal(body.useGps,true,'No quote without verified coordinates');
      assert.equal(body.latitude,delivery.coordinates.latitude);
      return reply(200,{revision:17,mode:'delivery',storeId:STORE,storeName:'Nogales',
        deliveryFeePen:5,paymentMethods:['cash'],paymentOptions:[],distanceSource:'STRAIGHT_LINE'});
    }
    assert.equal(body.mode,'pickup');
    return reply(200,{revision:17,mode:'pickup',storeId:STORE,storeName:'Nogales',
      deliveryFeePen:0,paymentMethods:['cash'],paymentOptions:[]});
  }
  if(u.includes('/agent-availability?')){
    return reply(200,{status:'AVAILABLE',available:true,storeId:STORE});
  }
  if(u.endsWith('/interactions')){
    assert.equal(body.catalogRevision,17);
    assert.equal(body.items[0].productId,PRODUCT);
    assert.equal(body.customer.firstName,'Ana');
    assert.equal(body.customer.phone,'+51999888777');
    assert.ok(options.headers['Idempotency-Key'],'Stable idempotency key required');
    if(createAckLost){createAckLost=false;throw Error('ACK lost in network');}
    orderCount++;
    selectedId=orderCount===1?firstId:secondId;
    return reply(201,{interactionId:selectedId,storeId:STORE,status:'PENDING'});
  }
  if(u.includes('/status?')){
    assert.ok(options.headers['X-Order-Access-Key'],'Customer-scoped access required');
    const messages=[];
    if(acceptCount>=1)messages.push({id:agent1,text:'Aceptar',createdAt:new Date().toISOString()});
    if(acceptCount>=2)messages.push({id:agent2,text:'Aceptado',createdAt:new Date().toISOString()});
    return reply(200,{interactionId:selectedId,storeId:STORE,status:'ACCEPTED',messagesAvailable:true,
      agentMessages:messages,operationalConversationStatus:'OPEN'});
  }
  if(u.endsWith('/message')){
    assert.equal(body.type,'FORM');
    assert.ok(options.headers['Idempotency-Key']!==options.headers['X-Order-Access-Key'],
      'Each FORM has its own key');
    const receipt=body.form.title==='PAGO AL RECIBIR'||body.form.title==='PAGO RECOJO - EFECTIVO';
    if(receipt)assert.ok(body.form.fields.some(f=>f.variable==='N.º de pedido'));
    else assert.ok(body.form.title.startsWith('VALIDACIÓN'),'First FORM required');
    return reply(200,{interactionId:selectedId,delivered:true,type:'FORM',
      messageId:receipt?'ca28da2e-487e-4aa7-9b48-aecb85e0ff02':'ca28da2e-487e-4aa7-9b48-aecb85e0ff01'});
  }
  throw Error('UNEXPECTED mocked URL '+method+' '+u);
};
try{
  const first=await e.newGuestOrder(data,cart,pickup,person);
  assert.equal(first.stage,'FIRST_WAITING');
  assert.equal(first.quote.mode,'pickup');
  assert.equal(requests.filter(x=>x.url.endsWith('/interactions')).length,1);
  assert.equal(requests.filter(x=>x.url.endsWith('/message')).length,1);
  assert.ok(first.firstExpiresAt,'Countdown only from policy after FORM ACK');
  const notYet=await e.checkFirstDecision(first);
  assert.equal(notYet.stage,'FIRST_WAITING','Technical assignment is NOT commercial acceptance');
  acceptCount=1;
  const accepted=await e.checkFirstDecision(first);
  assert.equal(accepted.stage,'PAYMENT_SELECTION');
  assert.equal(accepted.firstAgentMessageId,agent1);
  await assert.rejects(()=>e.sendPaymentForm({...first,stage:'FIRST_WAITING'},'cash',40),
    /aún no ha sido aceptado/);
  const sent=await e.sendPaymentForm(accepted,'cash',40);
  assert.equal(sent.stage,'PAYMENT_WAITING');
  assert.ok(sent.paymentExpiresAt,'Payment deadline after second FORM ACK');
  assert.deepEqual(sent.paymentBaselineIds,[agent1],'First acceptance becomes baseline');
  const noSecond=await e.checkPaymentDecision(sent);
  assert.equal(noSecond.stage,'PAYMENT_WAITING','First ACCEPTAR must not approve payment');
  acceptCount=2;
  const confirmed=await e.checkPaymentDecision(sent);
  assert.equal(confirmed.stage,'CONFIRMED');
  assert.equal(e.readGuestOrders().length,1);
  assert.equal(e.readGuestOrders()[0].total,40);
  e.clearForNextOrder(confirmed);
  assert.equal(e.readActiveOrder(),null,'New order no longer blocked by confirmed order');

  const second=await e.newGuestOrder(data,cart,delivery,person);
  assert.equal(second.stage,'FIRST_WAITING','Independent delivery from same session after pickup');
  assert.equal(second.quote.deliveryFeePen,5);
  assert.notEqual(second.requestId,first.requestId,'Independent idempotency per order');
  assert.equal(e.readGuestOrders().length,1,'Confirmed history preserved when new request starts');
  assert.ok(requests.some(x=>x.body?.mode==='delivery'&&x.body.latitude===delivery.coordinates.latitude),
    'Delivery only uses actual provided coordinates');
  const allPost=requests.filter(x=>x.method==='POST');
  assert.equal(allPost.filter(x=>x.url.endsWith('/interactions')).length,2,'Exactly two distinct orders');
  assert.equal(allPost.filter(x=>x.url.endsWith('/message')).length,3,'No FORM replay or duplicate');

  // Creating an unknown order cannot be silently cancelled.
  assert.equal(typeof e.resumeGuestCreation,'function');
  e.saveActiveOrder(null);
  const preCreate=JSON.parse(JSON.stringify(second));
  preCreate.interactionId=null;preCreate.stage='CREATING';preCreate.form1Acknowledged=false;
  e.saveActiveOrder(preCreate);
  await assert.rejects(()=>e.cancelGuestOrder(preCreate),/Recupérala con la misma clave/);
  assert.equal(e.readActiveOrder().requestId,preCreate.requestId);
  const originalKey=preCreate.requestId;
  acceptCount=0;
  const recovered=await e.resumeGuestCreation(preCreate);
  assert.equal(recovered.stage,'FIRST_WAITING');
  assert.equal(requests.filter(x=>x.url.endsWith('/interactions')).at(-1).headers['Idempotency-Key'],
    originalKey,'Recovery reuses the previous key');
  console.log('PASS: offline E2E 2 orders, payment accepted after fresh reply, no duplicate FORM, guest, pickup, GPS delivery, stable recovery.');
} finally {
  globalThis.fetch=original.fetch;
  if(original.sessionStorage===undefined)delete globalThis.sessionStorage;else globalThis.sessionStorage=original.sessionStorage;
  if(original.window===undefined)delete globalThis.window;else globalThis.window=original.window;
}
