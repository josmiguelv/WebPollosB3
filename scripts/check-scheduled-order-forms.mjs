import fs from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
const code=ts.transpileModule(fs.readFileSync('client/src/lib/storefront/scheduled-order-forms.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const exports={};new Function('exports',code)(exports);
const {scheduledDate,scheduledApproval,scheduledPayment,publicOrderCode}=exports;
assert.equal(publicOrderCode({interactionId:'560b5a79-6e6e-4cf2-aacb-439e018366bf'}),'B3-560B5A796E6E');
assert.equal(publicOrderCode({reservationId:'12345678-1234-4123-8123-123456789abc'}),'B3-123456781234');
assert.equal(publicOrderCode({}),null);
assert.equal(publicOrderCode({interactionId:'invalid'}),null);
assert.ok(fs.readFileSync('client/src/pages/WebOrdersLive.tsx','utf8').includes('publicOrderCode(s)'));
assert.ok(!fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8').includes('publicOrderCode(session)'), 'No mostrar el código de solicitud en checkout; conservarlo en Mis pedidos y FORM');
const receipt='https://integrador.integra-b2g.com/api/v1/mobile/payment-receipts/images/12345678-1234-4123-8123-123456789abc?s='+'a'.repeat(64);
const base={kind:'immediate',date:'2026-12-03',time:'15:30',interactionId:'12345678-1234-4123-8123-123456789abc',customer:{firstName:'QA',lastName:'Prueba',phone:'+51900000000'},items:[{name:'Producto QA',quantity:2,line:4000}],subtotal:40,paymentMethods:['cash','yape','plin']};
assert.equal(scheduledDate(base.date,base.time),'03/12/2026 · 3:30 p. m.');
assert.throws(()=>scheduledDate('2026-02-30','12:00'));
for(const mode of ['pickup','delivery']){
 const s={...base,mode,deliveryFeePen:mode==='pickup'?0:5,address:'Dirección QA',district:'Distrito QA'};
 s.form=scheduledApproval(s,'Sede QA');
 assert.equal(s.form.title,mode==='pickup'?'VALIDACIÓN DE RECOJO':'VALIDACIÓN DE RESERVA');
 for(const method of ['cash','yape','plin']){
  const p=scheduledPayment(s,{method,cashAmount:50,imageUrl:receipt});
  assert.equal(p.title,(mode==='pickup'?'PAGO RECOJO - ':'PAGO DE RESERVA - ')+(method==='cash'?'EFECTIVO':method.toUpperCase()));
  assert.equal(p.fields.length,method==='cash'?9:7);
  assert.equal(p.fields.find(f=>f.variable==='N.º de pedido').value,'B3-123456781234');
  assert.equal(p.fields.find(f=>f.variable===(mode==='pickup'?'Fecha y hora':'Fecha')).value,'03/12/2026 · 3:30 p. m.');
  if(method==='cash'){assert.equal(p.fields.at(-1).value,mode==='pickup'?'S/ 10.00':'S/ 5.00');assert.equal(p.imageUrl,undefined);}
  else assert.equal(p.imageUrl,receipt);
 }
 assert.throws(()=>scheduledPayment(s,{method:'cash',cashAmount:1}));
 assert.throws(()=>scheduledPayment(s,{method:'yape',imageUrl:'https://invalid.example/image.png'}));
}
console.log('PASS: FORM programado de recojo y delivery, efectivo, Yape, Plin, fecha, importes y comprobante');
