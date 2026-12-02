import fs from 'node:fs';
import assert from 'node:assert/strict';

const dir='client/public/brand/b3-order-states/';
const expected=[
 'b3_wait_first_form.avif','b3_wait_payment.avif',
 'b3_payment_confirmed_v2.png','b3_delivery_unavailable.avif',
 'b3_products_unconfirmed.avif','b3_request_cancelled.avif',
];
const component=fs.readFileSync('client/src/pages/B3StateIllustration.tsx','utf8');
const view=fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');
const css=fs.readFileSync('client/src/pages/carta-compra.css','utf8');
for(const name of expected){
 const path=dir+name;
 assert.ok(fs.existsSync(path),'Falta ilustración oficial: '+name);
 const bytes=fs.readFileSync(path);
 if(name.endsWith('.png')){
  assert.ok(bytes.length>8000&&bytes.length<2500000,'PNG oficial ilegible: '+name);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Formato PNG inválido: '+name);
 }else{
  assert.ok(bytes.length>8000&&bytes.length<100000,'AVIF ilegible o no optimizado: '+name);
  assert.equal(bytes.toString('ascii',4,12),'ftypavif','Formato AVIF inválido: '+name);
 }
 assert.ok(component.includes('/brand/b3-order-states/'+name),'No se utiliza recurso: '+name);
}
for(const key of [
  'state="wait_first_form"','state="wait_payment"',
  'state="payment_confirmed"','state="request_cancelled"',
  'state="products_unconfirmed"','state="delivery_unavailable"','state="order_confirmed"',
]){
 assert.ok(view.includes(key),'Estado visual incompleto: '+key);
}
assert.ok(view.includes("session?.stage==='REJECTED'&&")&&view.includes('!session.approvalMessageId&&!session.paymentFormSent&&!session.paymentMethod'),'Arte de productos no confirmados solo para rechazo previo al pago');
assert.ok(!view.includes('sin stock|agotad'),'El rechazo del primer FORM no requiere texto específico sobre stock');
assert.ok(view.includes("paymentScreen==='delivered'"),'Mostrar Te esperamos pronto al entregar');
assert.ok(view.includes('state="request_cancelled"'),'Conservar ilustración oficial de despedida para entrega');
assert.ok(view.includes("session.stage==='CANCELLED'?<B3StateIllustration state=\"request_cancelled\""),'Despedida oficial al cancelar, sin cambiar estado a entregado');
assert.ok(view.includes("paymentScreen==='verification'"),'Pago pendiente de verificación no equivale a confirmado');
assert.ok(view.includes("paymentScreen==='success'"),'El arte verde solo aparece cuando el servidor confirma');
assert.ok(css.includes('b3-ci-state-art'),'Falta presentación móvil de imágenes');
assert.ok(!component.includes('data:image/'),'Las imágenes deben ser recursos cacheables');
console.log('PASS: 6 imágenes oficiales y estados comerciales seguros.');

assert.ok(view.includes("session.paymentMethod==='cash'?<B3StateIllustration state=\"wait_first_form\"/>:<B3StateIllustration state=\"wait_payment\"/>"),'Espera diferenciada para efectivo y digital');
assert.ok(view.includes("session?.paymentMethod==='cash'?<B3StateIllustration state=\"order_confirmed\"/>:<B3StateIllustration state=\"payment_confirmed\"/>"),'Confirmación diferenciada para las cuatro modalidades');
assert.ok(component.includes('<strong>Pedido</strong><b>Confirmado</b>')&&css.includes('clip-path:inset(0 0 36% 0)'),'Variante gráfica de pedido sin texto de pago recibido');
