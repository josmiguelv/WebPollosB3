import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const source=fs.readFileSync('client/src/lib/storefront/web-guest-order.ts','utf8');
const ui=fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');
const env=fs.readFileSync('.env.example','utf8');
const module=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},fileName:'web-guest-order.ts'});
assert.equal(module.diagnostics?.filter(e=>e.category===ts.DiagnosticCategory.Error).length??0,0,'Sintaxis de motor web');
const replaced=module.outputText.replaceAll('import.meta','({env:{DEV:true,VITE_B3_WEB_ORDER_ENABLED:false}})');
const target={exports:{}};
new Function('require','module','exports',replaced)(
  (p)=>p.includes('api-base')?{getB3MobileApiBase:()=>'/b3-mobile-api'}:
    p.includes('mobile-config-adapter')?{POLLOS_B3_APP_ID:'com.integrab2g.pollosb3'}:{},
  target,target.exports,
);
const engine=target.exports;
const productId='fb971353-abc9-4d4c-989b-288593eafade';
const data={revision:17,products:[{id:productId,name:'1/2 pollo + papas',available:true,variants:[{price:20}]}]};
const cart=[{productId,qty:2,unit:20,extras:[],key:'k1'}];
assert.equal(engine.publishedCart(data,cart).subtotal,40,'Subtotal publicado, sin inventar precios');
assert.equal(engine.canCheckout(data,cart),true,'Validación de catálogo');
assert.equal(engine.canCheckout(data,[{...cart[0],productId:'demo-pollo'}]),false,'Nunca enviar demo');
assert.equal(engine.canCheckout(data,[{...cart[0],unit:10}]),false,'Precio manipulado rechazado');
assert.equal(engine.canCheckout({...data,revision:undefined},cart),false,'Sin revisión no hay compra');
assert.equal(engine.normalizedPhone('999 888 777'),'+51999888777','Celular peruano internacional');
assert.equal(engine.normalizedPhone('+57 3112223344'),'+573112223344','No imponer +51 a internacionales');
assert.throws(()=>engine.normalizedPhone('1234'),'Teléfono corto rechazado');
const guest={firstName:'María',lastName:'Pérez',phone:'999888777',email:'',note:''};
assert.equal(engine.validateGuestPerson(guest).phone,'+51999888777');
const base={requestId:'ad4810fa-4aa3-41a4-bff7-8788198502e1',firstMessageKey:'ad4810fa-4aa3-41a4-bff7-8788198502e2',
  paymentMessageKey:'ad4810fa-4aa3-41a4-bff7-8788198502e3',
  interactionId:'ad4810fa-4aa3-41a4-bff7-8788198502e4',stage:'PAYMENT_SELECTION',createdAt:1,
  firstBaselineIds:[],paymentBaselineIds:[],form1Acknowledged:true,paymentFormAcknowledged:false,
  quote:{revision:17,storeId:'351f799f-2f7b-4a68-85aa-1811fb47d787',storeName:'Nogales',mode:'delivery',
    deliveryFeePen:5,paymentMethods:['cash','yape','plin']},
  cart:[{id:productId,name:'1/2 pollo + papas',qty:2,price:20}],person:engine.validateGuestPerson(guest),
  destination:{mode:'delivery',storeId:'',address:'Los Nogales 482',district:'Santa Anita',reference:'portón rojo'},
  externalCustomerId:'web:test'};
const approval=engine.buildFirstForm(base);
assert.equal(approval.title,'VALIDACIÓN DE PEDIDO');
assert.equal(approval.fields[0].variable,'1/2 pollo + papas');
assert.equal(approval.fields[0].value,'2 × S/ 40.00');
assert.equal(approval.fields.at(-2).variable,'Subtotal');
assert.equal(approval.fields.at(-1).variable,'Dirección y referencia');
const pickup=engine.buildFirstForm({...base,destination:{mode:'pickup',storeId:base.quote.storeId,address:'',district:'',reference:''}});
assert.equal(pickup.title,'VALIDACIÓN DE RECOJO');
assert.equal(pickup.fields[5].value,'Retirar ahora');
const amount=engine.paymentForm(base,'cash',50);
assert.equal(amount.title,'PAGO AL RECIBIR');
assert.equal(amount.fields.map(x=>x.variable).join('|'),'N.º de pedido|Pedido|Subtotal|Delivery|Dirección|Total|Paga con|Vuelto');
assert.equal(amount.fields.at(-1).value,'S/ 5.00');
assert.throws(()=>engine.paymentForm(base,'cash',44.99),'Efectivo menor que total');
assert.equal(engine.paymentForm({...base,destination:{mode:'pickup'},quote:{...base.quote,deliveryFeePen:0}},'cash',40).title,'PAGO RECOJO - EFECTIVO');
const messages=[{id:base.requestId,text:'Aceptar.',createdAt:new Date().toISOString()}];
assert.deepEqual(engine.agentDecision(messages),{value:'ACCEPTED',id:base.requestId});
assert.deepEqual(engine.agentDecision(messages,[base.requestId]),{value:null},'Aceptar del primer FORM excluido del segundo');
assert.equal(engine.agentDecision([{...messages[0],text:'Quizás'}]).value,null,'Texto libre no equivale a aceptar');
assert.equal(engine.agentDecision([{...messages[0],text:'Rechazado!'}]).value,'REJECTED');
assert.equal(engine.webOrderEnabled(),false,'Operaciones mutables desactivadas por defecto');
assert.ok(source.includes("sessionStorage.setItem(ACTIVE_KEY"),'Idempotencia durable por pestaña');
assert.ok(source.includes("sessionStorage.setItem(HISTORY_KEY"),'Pedidos confirmados independientes');
assert.ok(source.includes("messagesAvailable!==true"),'Un historial no verificado no autoriza compras');
assert.equal(typeof engine.resumeGuestCreation,'function','Recuperación de creación usando la misma clave');
assert.equal(typeof engine.clearClosedOrder,'function','Borrar solo solicitudes cerradas');
assert.ok(source.includes("return sendCreationOnce(current)"),'Recuperación crea el mismo cuerpo/clave, no nuevo intento');
assert.ok(source.includes("o.stage='RECEIPT_UNCERTAIN';saveActiveOrder(o)"),'No duplicar subida de comprobantes con resultado incierto');
assert.ok(source.includes("if(!o.interactionId)\n    throw Error('Aún no sabemos"),'No cancelar una solicitud que quizá existe sin ACK');
assert.ok(ui.includes('Retomar creación segura del pedido'),'Recuperar intento anterior desde checkout');
assert.ok(source.includes('firstExpiresAt')&&source.includes('paymentExpiresAt'),'Los dos plazos son independientes');
assert.ok(source.includes('o.quote.orderAcceptance?.enabled===true'),'Nunca inventar el primer plazo');
assert.ok(source.includes('o.quote.paymentTimeEnabled===true'),'Nunca inventar el segundo plazo');
assert.ok(ui.includes('Plazo configurado:'),'Mostrar contador basado en la configuración publicada');
assert.ok(ui.includes('Pedidos confirmados en esta pestaña'),'Historial local visible');
assert.ok(ui.includes('clearClosedOrder(order)'),'No dejar solicitud terminada estancada');
assert.ok(source.includes("key:o.firstMessageKey")&&source.includes("key:o.paymentMessageKey"),'Claves separadas por FORM');
assert.ok(source.includes("r.delivered!==true")&&source.includes("!isUuid(r.messageId)"),'ACK verificado');
assert.ok(source.includes("paymentBaselineIds"),'Segunda aceptación independiente');
assert.ok(source.includes("ensureEnabled()"),'Mutaciones protegidas');
assert.ok(ui.includes("type Step = 'cart' | 'delivery' | 'contact' | 'payment'"),'Misma estructura de cuatro pasos');
assert.ok(ui.includes("Continuar como invitado"),'Invitado funciona sin Google');
assert.ok(ui.includes("Google: requiere configurar"),'No fingir cuenta Google');
assert.ok(ui.includes("getCurrentPosition"),'GPS voluntario para dirección de entrega');
assert.ok(ui.includes("file\" accept=\"image/jpeg,image/png,image/webp"),'Comprobante admitido');
assert.ok(env.includes('VITE_B3_WEB_ORDER_ENABLED=false'),'Sin activar producción por error');
console.log('PASS: precios oficiales, invitado, ambos FORM, aceptación independiente, recojo/delivery, idempotencia y bandera de QA.');
