import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';
import type { CheckoutQuote } from './web-checkout-validation';
import { validatePublishedCart, splitCustomerName, buildOrderApprovalForm } from './web-order-flow';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import { isWebOrderingEnabled } from './web-qa-config';
import { getB3MobileApiBase } from './api-base';
import { storeCanReceive, storeModeEnabled, canReserveAt } from './store-reception';
import { scheduledApproval, scheduledPayment, publicOrderCode } from './scheduled-order-forms';

export type B3Mode = 'delivery'|'pickup';
export type B3Method = 'yape'|'plin'|'cash'|'card';
export type B3Stage = 'PREPARED'|'CREATING'|'FORM_UNCERTAIN'|'WAITING_APPROVAL'|'APPROVED'|
 'PAYMENT_PENDING'|'PAYMENT_UNCERTAIN'|'AWAITING_VERIFICATION'|'CONFIRMED'|'DELIVERED'|'REJECTED'|'EXPIRED'|'CANCELLED';
export type B3AgentMessage = {id:string;text:string;createdAt:string;type?:string;imageUrl?:string};
export type B3WebSession = {
 kind:'immediate'|'reservation';stage:B3Stage;appId:string;storeId:string;
 interactionId?:string;reservationId?:string;
 accessKey:string;createKey:string;formKey:string;paymentFormKey?:string;
 createdAt:number;acceptedAt?:number;approvalDeadlineAt?:string|null;paymentExpiresAt?:string|null;
 firstFormSent?:boolean;paymentFormSent?:boolean;paymentMethod?:B3Method;
 communicationClosed?:boolean;
 rejectionClosePending?:boolean;rejectionCloseNextAt?:number;rejectionCloseAttempts?:number;
 approvalMessageId?:string;paymentMessageId?:string;paymentBaseline?:string[];
 customerExternalId:string;revision:number;
 items:Array<{productId:string;quantity:number;name:string;line:number;imageUrl?:string}>;
 subtotal:number;deliveryFeePen:number;mode:B3Mode;paymentMethods:B3Method[];
 address?:string;district?:string;reference?:string;note?:string;date?:string;time?:string;
 customer:{firstName:string;lastName:string;phone:string;email?:string};
 messages?:B3AgentMessage[];outgoing?:Array<{id:string;text:string;createdAt:string;imageUrl?:string}>;
 form?:{title:string;subtitle:string;fields:Array<{variable:string;value:string}>};
 paymentForm?:{title:string;subtitle:string;imageUrl?:string;fields:Array<{variable:string;value:string}>};
 fingerprint:string;
 cartSnapshot?:Array<{key:string;productId:string;qty:number;unit:number}>;
 cartSettlementPending?:boolean;
};
const SESSION_KEY='b3-web-commerce-session-v1';
const CUSTOMER_KEY='b3-web-anon-identifier-v1';
const HISTORY_KEY='b3-web-completed-orders-v1';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const METHODS=new Set(['yape','plin','cash','card']);
function uid(){if(!crypto?.randomUUID)throw Error('La compra necesita HTTPS para crear identificadores seguros.');return crypto.randomUUID();}
function apiRoot(){return import.meta.env.DEV||import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY==='true' ? '/b3-mobile-api' : getB3MobileApiBase();}
function ensureEnabled(){if(!isWebOrderingEnabled())throw Error('El envío de pedidos web está deshabilitado.');}
function anonymousId(){
 let id=sessionStorage.getItem(CUSTOMER_KEY);
 if(!id||!/^web_[a-f0-9-]{36}$/.test(id)){id='web_'+uid();sessionStorage.setItem(CUSTOMER_KEY,id);}
 return id;
}
export function readWebSession():B3WebSession|null{
 try{
  const saved:unknown=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return null;
  const x=saved as B3WebSession;
  return UUID.test(x.accessKey)&&UUID.test(x.createKey)&&UUID.test(x.storeId)&&
   x.appId===POLLOS_B3_APP_ID&&['immediate','reservation'].includes(x.kind)?x:null;
 }catch{return null;}
}
const finished=new Set<B3Stage>(['CONFIRMED','DELIVERED','REJECTED','EXPIRED','CANCELLED']);
const terminal=new Set<B3Stage>(['DELIVERED','REJECTED','EXPIRED','CANCELLED']);
export const WEB_ORDERS_CHANGED='b3-web-orders-changed';
export function isTrackableWebOrder(s:B3WebSession|null){
 return !!s&&!terminal.has(s.stage)&&!s.communicationClosed&&!(s.kind==='reservation'&&s.stage==='CONFIRMED');
}
export function readWebOrderHistory():B3WebSession[]{
 try{
  const rows:unknown=JSON.parse(sessionStorage.getItem(HISTORY_KEY)||'[]');
  return Array.isArray(rows)?rows.filter((x):x is B3WebSession=>
   !!x&&typeof x==='object'&&typeof x.accessKey==='string'&&UUID.test(x.accessKey)&&
   UUID.test(x.createKey)&&x.appId===POLLOS_B3_APP_ID):[];
 }catch{return [];}
}
export function readWebOrder(key:string):B3WebSession|null{
 const active=readWebSession();
 return active?.createKey===key?active:readWebOrderHistory().find(s=>s.createKey===key)||null;
}
export function listWebOrders():B3WebSession[]{
 const active=readWebSession();
 return [...(active?[active]:[]),...readWebOrderHistory().filter(s=>s.createKey!==active?.createKey)];
}
export function readCheckoutSession():B3WebSession|null{
 const active=readWebSession();
 return active&&!finished.has(active.stage)?active:null;
}
function writeHistory(value:B3WebSession){
 const rows=[value,...readWebOrderHistory().filter(x=>x.createKey!==value.createKey)];
 // Never evict a live interaction or a basket settlement awaiting persistence.
 const keep=rows.filter(s=>isTrackableWebOrder(s)||s.cartSettlementPending||s.rejectionClosePending);
 const closed=rows.filter(s=>!isTrackableWebOrder(s)&&!s.cartSettlementPending&&!s.rejectionClosePending).slice(0,15);
 sessionStorage.setItem(HISTORY_KEY,JSON.stringify([...keep,...closed].sort((a,b)=>b.createdAt-a.createdAt)));
}
function notifyOrders(){window.dispatchEvent(new Event(WEB_ORDERS_CHANGED));}
export function saveWebSession(value:B3WebSession):B3WebSession{
 const active=readWebSession(),old=readWebOrderHistory().find(x=>x.createKey===value.createKey);
 const ownsCheckout=active?.createKey===value.createKey;
 // A late response for an archived order cannot replace the new checkout.
 if(old&&(terminal.has(old.stage)&&old.stage!==value.stage||old.stage==='CONFIRMED'&&!finished.has(value.stage)))return Object.assign(value,old);
 if(finished.has(value.stage)||old){
  if(ownsCheckout&&value.kind==='immediate'&&['CONFIRMED','DELIVERED'].includes(value.stage)&&value.paymentFormSent===true)
   value.cartSettlementPending=true;
  else if(old)value.cartSettlementPending=old.cartSettlementPending===true;
  writeHistory(value);
  if(ownsCheckout)sessionStorage.removeItem(SESSION_KEY);
 }else if(ownsCheckout||(!active&&value.stage==='PREPARED')){
  sessionStorage.setItem(SESSION_KEY,JSON.stringify(value));
 }else throw Error('La solicitud ya no corresponde a la compra activa.');
 notifyOrders();
 return value;
}
export function acknowledgeCartSettlement(key:string){
 const order=readWebOrderHistory().find(s=>s.createKey===key);
 if(order?.cartSettlementPending)writeHistory({...order,cartSettlementPending:false});
}
export function clearFinishedWebSession(){
 const s=readWebSession();
 if(s&&finished.has(s.stage))saveWebSession(s);
}
export function hasActiveWebSession(){return !!readCheckoutSession();}
async function request(path:string,opts:{
 method?:'GET'|'POST';body?:unknown;accessKey?:string;idempotencyKey?:string;
 signal?:AbortSignal;raw?:Blob;contentType?:string;chatImage?:boolean;
}={}):Promise<Record<string,unknown>>{
 const headers:Record<string,string>={Accept:'application/json'};
 if(opts.accessKey)headers['X-Order-Access-Key']=opts.accessKey;
 if(opts.idempotencyKey)headers['Idempotency-Key']=opts.idempotencyKey;
 if(opts.body!==undefined)headers['Content-Type']='application/json';
 if(opts.chatImage)headers['X-Chat-Image-Text']='Imagen adjunta';
 if(opts.raw)headers['Content-Type']=opts.contentType||opts.raw.type;
 let result:Response;
 try{
  result=await fetch(apiRoot()+path,{method:opts.method||'GET',credentials:'omit',cache:'no-store',redirect:'error',
   headers,body:opts.raw??(opts.body===undefined?undefined:JSON.stringify(opts.body)),signal:opts.signal});
 }catch{throw Error('No se confirmó la comunicación con Pollos B3. Conservamos la solicitud para verificarla sin duplicarla.');}
 const data:unknown=await result.json().catch(()=>null);
 if(!result.ok){
  const detail=data&&typeof data==='object'&&'error' in data&&typeof data.error==='string'?
   data.error:'Operación no disponible';
  throw Error(detail+' (HTTP '+result.status+').');
 }
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Respuesta inválida del Integrador.');
 return data as Record<string,unknown>;
}
function phoneOk(phone:string){return /^9\d{8}$/.test(phone)||/^\+[1-9]\d{6,14}$/.test(phone);}
function customerOf(name:string,phone:string,email:string|undefined,reservation:boolean){
 const {firstName,lastName}=splitCustomerName(name);
 const mobile=phone.trim();
 if(!phoneOk(mobile)||reservation&&!/^9\d{8}$/.test(mobile))
  throw Error(reservation?'La reserva requiere un número peruano de 9 dígitos.':
   'Ingresa un teléfono válido con prefijo internacional o un móvil peruano de 9 dígitos.');
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))throw Error('Verifica el correo electrónico.');
 return {firstName,lastName,phone:mobile,...(email?.trim()?{email:email.trim()}: {})};
}
function fieldsForPickup(s:B3WebSession,storeName:string){
 const items=s.items.map(i=>i.quantity+' × '+i.name+' — S/ '+(i.line/100).toFixed(2)).join(' · ');
 if(items.length>500)throw Error('Reduce el número de productos para enviar el formulario de recojo.');
 return {title:'VALIDACIÓN DE RECOJO',subtitle:'Confirmar disponibilidad para recojo en tienda',
  fields:[
   {variable:'Tienda de recojo',value:storeName},
   {variable:'Modalidad',value:'Recojo ahora'},
   {variable:'Productos',value:items},
   {variable:'Subtotal',value:'S/ '+s.subtotal.toFixed(2)},
  ]};
}
function checkQuote(data:B3Catalog,cart:CartItem[],quote:CheckoutQuote,mode:B3Mode,scheduled?:{date:string;time:string}){
 const checked=validatePublishedCart(data,cart);
 if(quote.revision!==checked.revision||quote.mode!==mode)throw Error('La cotización ya no corresponde al carrito.');
 const store=data.stores.find(x=>x.id===quote.storeId&&storeModeEnabled(x,mode)&&storeCanReceive(x)&&(!scheduled||canReserveAt(x,scheduled.date,scheduled.time)));
 if(!store)
  throw Error('La sede elegida no está habilitada.');
 if(!Number.isFinite(quote.deliveryFeePen)||quote.deliveryFeePen<0||(mode==='pickup'&&quote.deliveryFeePen!==0))throw Error('La tarifa no está validada.');
 return checked;
}
export function prepareImmediateWebOrder(input:{
 data:B3Catalog;cart:CartItem[];quote:CheckoutQuote;mode:B3Mode;
 address?:string;district?:string;reference?:string;note?:string;name:string;phone:string;email?:string;
 scheduled?:{date:string;time:string};
}):B3WebSession{
 ensureEnabled();
 clearFinishedWebSession();
 if(hasActiveWebSession())throw Error('Existe una solicitud en curso. Primero consulta o cancela el pedido anterior.');
 const checked=checkQuote(input.data,input.cart,input.quote,input.mode,input.scheduled);
 const customer=customerOf(input.name,input.phone,input.email,!!input.scheduled);
 if(input.scheduled&&/^9\d{8}$/.test(customer.phone))customer.phone='+51'+customer.phone;
 const address=(input.address||'').trim(),district=(input.district||'').trim(),reference=(input.reference||'').trim();
 const note=(input.note||'').replace(/\s+/g,' ').trim();
 if(note.length>450||/[\x00-\x1f]/.test(note))throw Error('Las observaciones superan el límite permitido.');
 if(input.mode==='delivery'&&(address.length<6||district.length<2||address.length>180||
  district.length>80||reference.length>180))throw Error('Confirma tu dirección, distrito y referencia.');
 const snapshot=JSON.stringify({revision:checked.revision,items:checked.items.map(x=>[x.productId,x.quantity]),
  storeId:input.quote.storeId,mode:input.mode,address,district,scheduled:input.scheduled});
 const prepared:B3WebSession={
  kind:'immediate',stage:'PREPARED',appId:POLLOS_B3_APP_ID,storeId:input.quote.storeId,
  accessKey:uid(),createKey:'',formKey:uid(),createdAt:Date.now(),
  customerExternalId:anonymousId(),revision:checked.revision,
  items:checked.items.map(item=>({...item,
   imageUrl:input.data.products.find(product=>product.id===item.productId)?.imageUrl})),
  subtotal:checked.subtotal,deliveryFeePen:input.quote.deliveryFeePen,mode:input.mode,
  paymentMethods:input.quote.paymentMethods.map(x=>x.toLowerCase()==='efectivo'?'cash':x.toLowerCase() as B3Method).filter(x=>METHODS.has(x)),
  ...(input.mode==='delivery'?{address,district,reference}:{}),
  ...(note?{note}:{}),
  customer, fingerprint:snapshot,
  cartSnapshot:input.cart.map(({key,productId,qty,unit})=>({key,productId,qty,unit})),
  ...(input.scheduled?{date:input.scheduled.date,time:input.scheduled.time}:{}),
 };
 prepared.createKey=prepared.accessKey; // CREATE idempotency key is also the scoped read access key.
 const store=input.data.stores.find(x=>x.id===input.quote.storeId)!;
 prepared.form=input.scheduled?scheduledApproval(prepared,store.name):input.mode==='delivery'?
  buildOrderApprovalForm(checked.items,checked.subtotal,address,district,reference):
  fieldsForPickup(prepared,store.name);
 // The direct-form endpoint rejects control characters; the legacy template
 // separates multiple products with newlines, so normalize for browser FORM.
 prepared.form.fields=prepared.form.fields.map(field=>({
  ...field,value:field.value.replace(/[\r\n]+/g,' · ').trim(),
 }));
 if(note&&!input.scheduled)prepared.form.fields.push({variable:'Observaciones',value:note});
 prepared.form.fields=orderAgentFields(prepared.form.fields);
 return saveWebSession(prepared);
}
// Stable ordering: preserve product lines and all original field values.
function orderAgentFields<T extends {variable:string}>(fields:T[]):T[]{
 const priority=(label:string)=>{
  const name=label.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  if(['solicitud','n.º de pedido'].includes(name))return 0;
  if(['direccion','direccion y referencia','tienda de recojo','sede de recojo','referencia'].includes(name))return 1;
  if(['modalidad','fecha','fecha y hora'].includes(name))return 2;
  if(name==='observaciones')return 3;
  if(['subtotal','delivery','total','paga con','vuelto'].includes(name))return 5+['subtotal','delivery','total','paga con','vuelto'].indexOf(name);
  return 4;
 };
 return [...fields].sort((a,b)=>priority(a.variable)-priority(b.variable));
}
async function postForm(s:B3WebSession,form:B3WebSession['form'],key:string,receipt=false){
 if(!s.interactionId||!form)throw Error('Interacción pendiente de confirmación.');
 const body=receipt?{appId:s.appId,storeId:s.storeId,form}:
  {appId:s.appId,storeId:s.storeId,type:'FORM',form};
 const data=await request('/interactions/'+s.interactionId+(receipt?'/payment-receipt':'/message'),{
  method:'POST',body,accessKey:s.accessKey,idempotencyKey:key});
 if(data.delivered!==true||data.type!=='FORM'||data.interactionId!==s.interactionId||
  typeof data.messageId!=='string'||!UUID.test(data.messageId))
  throw Error('El Integrador no confirmó el formulario de pedido.');
 return String(data.messageId);
}
export async function submitImmediateWebOrder(s:B3WebSession):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||!s.form||!['PREPARED','CREATING','FORM_UNCERTAIN'].includes(s.stage))
  throw Error('Esta solicitud no se puede enviar nuevamente.');
 const body={
  appId:s.appId,storeId:s.storeId,catalogRevision:s.revision,
  customerExternalId:s.customerExternalId,
  items:s.items.map(({productId,quantity})=>({productId,quantity})),
  customer:{...s.customer,mode:s.mode,...(s.mode==='delivery'?{
   address:s.address,district:s.district,reference:s.reference}: {})},
 };
 if(!s.interactionId){
  s.stage='CREATING';saveWebSession(s);
  const response=await request('/interactions',{method:'POST',body,idempotencyKey:s.createKey});
  if(typeof response.interactionId!=='string'||!UUID.test(response.interactionId)||
    response.storeId!==s.storeId||!['PENDING','ACCEPTED'].includes(String(response.status)))
   throw Error('El Integrador no confirmó la interacción.');
  s.interactionId=response.interactionId;saveWebSession(s);
 }
 if(!s.firstFormSent){
  // If acknowledgement is lost, never send another FORM blindly.
  try{await postForm(s,s.form,s.formKey);s.firstFormSent=true;}
  catch(error){s.stage='FORM_UNCERTAIN';saveWebSession(s);throw error;}
 }
 s.stage='WAITING_APPROVAL';saveWebSession(s);
 return s;
}
// Same authorized transport close as Android; never change the displayed rejection to cancellation.
const rejectionClosesInFlight=new Set<string>();
async function closeRejectedWebOrder(s:B3WebSession):Promise<void>{
 const key=s.createKey;
 if(!s.rejectionClosePending||s.communicationClosed||s.stage!=='REJECTED'||s.kind!=='immediate'||
    !s.interactionId||!UUID.test(s.interactionId)||!UUID.test(s.accessKey)||!UUID.test(s.storeId)||
    rejectionClosesInFlight.has(key)||Date.now()<(s.rejectionCloseNextAt||0))return;
 rejectionClosesInFlight.add(key);
 try{
  const result=await request('/interactions/'+s.interactionId+'/communication-close',{
   method:'POST',body:{appId:s.appId,storeId:s.storeId,reason:'CLIENT_CANCELLED'},accessKey:s.accessKey,
   signal:AbortSignal.timeout(12000)});
  if(result.interactionId!==s.interactionId||result.communicationStatus!=='CLOSED'||result.status!=='CANCELLED')
   throw Error('Cierre no confirmado');
  const latest=readWebOrder(key);
  if(latest?.stage==='REJECTED'&&latest.interactionId===s.interactionId){
   Object.assign(s,latest,{communicationClosed:true,rejectionClosePending:false});
   saveWebSession(s);
  }
 }catch{
  const latest=readWebOrder(key);
  if(latest?.rejectionClosePending&&latest.interactionId===s.interactionId){
   const attempts=Math.min(20,(latest.rejectionCloseAttempts||0)+1);
   saveWebSession({...latest,rejectionCloseAttempts:attempts,rejectionCloseNextAt:Date.now()+Math.min(300000,15000*2**Math.min(5,attempts-1))});
  }
 }finally{rejectionClosesInFlight.delete(key)}
}
export async function flushRejectedWebOrderCloses(){
 if(!isWebOrderingEnabled())return;
 for(const s of listWebOrders().filter(x=>x.rejectionClosePending))await closeRejectedWebOrder(s);
}
function savePolledWebOrder(s:B3WebSession){
 if(s.stage==='REJECTED'&&s.kind==='immediate'&&s.interactionId&&!s.communicationClosed){
  s.rejectionClosePending=true;
  saveWebSession(s);
  void closeRejectedWebOrder(s);
  return s;
 }
 return saveWebSession(s);
}
export async function pollImmediateWebOrder(s:B3WebSession,approvalBypass=false):Promise<B3WebSession>{
 if(terminal.has(s.stage))return s;
 const original=JSON.stringify(s);
 if(!s.interactionId)throw Error('No se recibió la interacción del pedido.');
 const params=new URLSearchParams({appId:s.appId,storeId:s.storeId});
 const response=await request('/interactions/'+s.interactionId+'/status?'+params,{
  accessKey:s.accessKey});
 if(response.interactionId!==s.interactionId||response.storeId!==s.storeId)
  throw Error('El seguimiento corresponde a otra solicitud.');
 // Discard responses started before another action advanced the same order.
 const latest=readWebOrder(s.createKey);
 if(!latest)throw Error('La solicitud ya no se encuentra en esta sesión.');
 if(JSON.stringify(latest)!==original)return Object.assign(s,latest);
 const status=String(response.status||'');
 const acceptance=response.acceptance;
 if(acceptance&&typeof acceptance==='object'&&!Array.isArray(acceptance)){
  const policy=acceptance as Record<string,unknown>;
  if(typeof policy.deadlineAt==='string'&&Number.isFinite(Date.parse(policy.deadlineAt)))
   s.approvalDeadlineAt=policy.deadlineAt;
 }
 if(status==='EXPIRED'||status==='CANCELLED'||status==='REJECTED'){
  s.stage=status==='CANCELLED'?'CANCELLED':status==='EXPIRED'?'EXPIRED':'REJECTED';
  return savePolledWebOrder(s);
 }
 if(!['PENDING','ACCEPTED'].includes(status))
  throw Error('Estado de atención desconocido.');
 const messages=Array.isArray(response.agentMessages)?
  response.agentMessages.filter((row):row is B3AgentMessage=>
   !!row&&typeof row==='object'&&typeof row.id==='string'&&UUID.test(row.id)&&
   typeof row.text==='string'&&typeof row.createdAt==='string').slice(-100):[];
 if(response.messagesAvailable===true)s.messages=messages;
 const agentDecision=(items:B3AgentMessage[],deadline?:string|null)=>{
  const ordered=items.filter(msg=>{
    const timestamp=Date.parse(msg.createdAt);
    return Number.isFinite(timestamp)&&timestamp>=s.createdAt-15_000&&
      (!deadline||timestamp<=Date.parse(deadline));
  }).sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
  for(const msg of ordered){
   const value=msg.text.toLocaleLowerCase('es-PE').trim().replace(/[.!]+$/,'').trim();
   if(['aceptar','acepto','aceptado','aceptada'].includes(value))return {kind:'ACCEPTED',message:msg};
   if(['rechazar','rechazado','rechazada'].includes(value))return {kind:'REJECTED',message:msg};
  }
  return null;
 };
 if(['PREPARED','CREATING','FORM_UNCERTAIN','WAITING_APPROVAL'].includes(s.stage)){
  if(!s.firstFormSent){saveWebSession(s);return s;}
  const decided=response.messagesAvailable===true?agentDecision(messages,s.approvalDeadlineAt):null;
  if(decided?.kind==='REJECTED')s.stage='REJECTED';
  else if(decided?.kind==='ACCEPTED'){
   s.stage='APPROVED';s.approvalMessageId=decided.message.id;
   s.acceptedAt=Date.parse(decided.message.createdAt)||Date.now();
  }else if(approvalBypass&&!s.date){s.stage='APPROVED';s.acceptedAt=Date.now();}
  else if(['CLOSED','RESOLVED'].includes(String(response.operationalConversationStatus))&&response.messagesAvailable===true)
   s.stage='REJECTED';
 }else if(['PAYMENT_PENDING','PAYMENT_UNCERTAIN','AWAITING_VERIFICATION'].includes(s.stage)&&s.paymentFormSent){
  const newer=messages.filter(m=>!s.paymentBaseline?.includes(m.id)&&m.id!==s.approvalMessageId);
  const decided=response.messagesAvailable===true?agentDecision(newer):null;
  if(decided?.kind==='ACCEPTED'){s.stage='CONFIRMED';s.paymentMessageId=decided.message.id;}
  if(decided?.kind==='REJECTED')s.stage='REJECTED';
 }
 return savePolledWebOrder(s);
}
export async function beginImmediatePayment(s:B3WebSession):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||s.stage!=='APPROVED'||!s.interactionId)
  throw Error('La solicitud debe ser aceptada antes de continuar al pago.');
 const response=await request('/interactions/'+s.interactionId+'/payment',{
  method:'POST',body:{appId:s.appId,storeId:s.storeId},accessKey:s.accessKey});
 const status=String(response.status);
 if(!['PAYMENT_PENDING','PAYMENT_AUTO_APPROVED'].includes(status))
  throw Error('El servidor no confirmó el inicio de la etapa de pago.');
 s.stage='PAYMENT_PENDING';s.paymentExpiresAt=
  typeof response.expiresAt==='string'?response.expiresAt:null;
 return saveWebSession(s);
}
function paymentFields(s:B3WebSession,total:number,cashAmount?:number){
 const destination=s.mode==='delivery'?[s.address,s.district,s.reference?.trim()? 'Referencia: '+s.reference.trim():undefined].filter(Boolean).join(', '):
  'Recojo en tienda';
 const rows=[
  {variable:'Solicitud',value:publicOrderCode(s)||''},
  {variable:'Pedido',value:s.items.map(i=>i.quantity+' × '+i.name).join(' · ')},
  {variable:'Subtotal',value:'S/ '+s.subtotal.toFixed(2)},
  {variable:'Delivery',value:'S/ '+s.deliveryFeePen.toFixed(2)},
  {variable:'Dirección',value:destination},
  {variable:'Total',value:'S/ '+total.toFixed(2)},
 ];
 if(s.note?.trim())rows.push({variable:'Observaciones',value:s.note.trim()});
 if(rows.some(r=>!r.value||r.value.length>500))
  throw Error('El detalle del pago es demasiado largo para el formulario.');
 if(cashAmount!==undefined){
  if(!Number.isFinite(cashAmount)||cashAmount<total)throw Error('El efectivo no cubre el monto total.');
  rows.push({variable:'Paga con',value:'S/ '+cashAmount.toFixed(2)},
   {variable:'Vuelto',value:'S/ '+(cashAmount-total).toFixed(2)});
 }
 return rows;
}
export async function uploadWebReceipt(s:B3WebSession,file:File):Promise<string>{
 ensureEnabled();
 if(s.kind!=='immediate'||s.stage!=='PAYMENT_PENDING'||!s.interactionId)
  throw Error('No hay una solicitud aprobada para adjuntar un comprobante.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<=0||file.size>4*1024*1024)
  throw Error('Adjunta una imagen JPG, PNG o WebP de hasta 4 MB.');
 const query=new URLSearchParams({appId:s.appId,storeId:s.storeId});
 const response=await request('/interactions/'+s.interactionId+'/payment-receipt/upload?'+query,{
  method:'POST',raw:file,contentType:file.type,accessKey:s.accessKey});
 if(typeof response.imageUrl!=='string')
  throw Error('El comprobante no obtuvo una URL válida.');
 const image=new URL(response.imageUrl);
 const expectedOrigin=new URL(getB3MobileApiBase()).origin;
 if(image.protocol!=='https:'||image.origin!==expectedOrigin||
   image.username||image.password||image.hash||
   !image.pathname.startsWith('/api/v1/mobile/payment-receipts/images/')||
   !UUID.test(image.pathname.slice('/api/v1/mobile/payment-receipts/images/'.length))||
   image.searchParams.size!==1||!/^[a-f0-9]{64}$/i.test(image.searchParams.get('s')||'')){
  throw Error('El comprobante no está firmado por el Integrador autorizado.');
 }
 return image.href;
}
export async function sendImmediatePayment(s:B3WebSession,input:{
 method:B3Method;imageUrl?:string;cashAmount?:number;
}):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||s.stage!=='PAYMENT_PENDING'||!s.interactionId)
  throw Error('El pedido todavía no está autorizado para enviar pago.');
 if(!METHODS.has(input.method)||!s.paymentMethods.includes(input.method))
  throw Error('El método no está publicado para esta sede y modalidad.');
 if(input.method==='card')throw Error('No se ha confirmado una pasarela web para tarjeta.');
 const total=Math.round((s.subtotal+s.deliveryFeePen)*100)/100;
 const isCash=input.method==='cash';
 if(!isCash&&!input.imageUrl)throw Error('Falta adjuntar el comprobante autorizado.');
 if(s.date&&(!s.approvalMessageId||!s.firstFormSent))throw Error('La reserva requiere la aceptación real del primer FORM.');
 if(s.paymentExpiresAt&&Date.parse(s.paymentExpiresAt)<=Date.now())throw Error('El plazo de pago terminó.');
 const form=s.date?scheduledPayment(s,input):{
  title:isCash?'PAGO AL RECIBIR':'PAGO REALIZADO - '+input.method.toUpperCase(),
  subtitle:isCash?'Confirmar pedido con pago en efectivo':'Comprobante adjunto',
  ...(!isCash?{imageUrl:input.imageUrl}: {}),
  fields:paymentFields(s,total,isCash?input.cashAmount:undefined),
 };
 form.fields=orderAgentFields(form.fields);
 if(!s.paymentFormKey)s.paymentFormKey=uid();
 s.paymentMethod=input.method;
 s.paymentForm=form;
 saveWebSession(s);
 // Baseline before second FORM; the first commercial ACCEPTED must not confirm payment.
 const params=new URLSearchParams({appId:s.appId,storeId:s.storeId});
 const status=await request('/interactions/'+s.interactionId+'/status?'+params,{accessKey:s.accessKey});
 if(status.messagesAvailable!==true||!Array.isArray(status.agentMessages)||(s.date&&(status.interactionId!==s.interactionId||status.storeId!==s.storeId||!['PENDING','ACCEPTED'].includes(String(status.status))||!status.agentMessages.some(m=>m&&typeof m==='object'&&m.id===s.approvalMessageId))))
  throw Error('No se pudo obtener el historial verificado del agente. No enviaremos un segundo FORM sin distinguir la aprobación anterior.');
 if(s.paymentExpiresAt&&Date.parse(s.paymentExpiresAt)<=Date.now())throw Error('El plazo de pago terminó.');
 s.paymentBaseline=Array.isArray(status.agentMessages)?
  status.agentMessages.filter((m):m is B3AgentMessage=>!!m&&typeof m==='object'&&typeof m.id==='string')
   .map(m=>m.id):[];
 saveWebSession(s);
 try{
  s.paymentMessageId=await postForm(s,form,s.paymentFormKey,!isCash);
  s.paymentFormSent=true;s.stage='AWAITING_VERIFICATION';saveWebSession(s);
 }catch(error){s.stage='PAYMENT_UNCERTAIN';saveWebSession(s);throw error;}
 return s;
}
/** Replay exactly the same prepared FORM and idempotency key after a lost ACK.
 * Never upload another receipt or create a second commercial interaction. */
export async function retryUncertainPaymentForm(s:B3WebSession):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||s.stage!=='PAYMENT_UNCERTAIN'||!s.paymentForm||!s.paymentFormKey||!s.interactionId)
  throw Error('No se encontró un formulario de pago preparado para recuperar.');
 const id=await postForm(s,s.paymentForm,s.paymentFormKey,!!s.paymentForm.imageUrl);
 s.paymentMessageId=id;s.paymentFormSent=true;s.stage='AWAITING_VERIFICATION';
 return saveWebSession(s);
}
export async function readWebPaymentWindow(s:B3WebSession):Promise<B3WebSession>{
 if(!s.interactionId)return s;
 const original=JSON.stringify(s);
 const params=new URLSearchParams({appId:s.appId,storeId:s.storeId});
 const response=await request('/interactions/'+s.interactionId+'/payment?'+params,{accessKey:s.accessKey});
 const latest=readWebOrder(s.createKey);
 if(!latest)throw Error('La solicitud ya no se encuentra en esta sesión.');
 if(JSON.stringify(latest)!==original)return Object.assign(s,latest);
 if(response.status==='EXPIRED')s.stage='EXPIRED';
 if(typeof response.expiresAt==='string')s.paymentExpiresAt=response.expiresAt;
 return saveWebSession(s);
}
export async function cancelWebOrder(s:B3WebSession):Promise<B3WebSession>{
 ensureEnabled();
 if(['REJECTED','CANCELLED','EXPIRED','CONFIRMED','DELIVERED'].includes(s.stage))return s;
 if(s.kind==='reservation'){
  if(!s.reservationId){s.stage='CANCELLED';return saveWebSession(s);}
  const response=await request('/reservations/'+s.reservationId+'/cancel',{
   method:'POST',body:{appId:s.appId},accessKey:s.accessKey});
  if(response.status!=='CANCELLED')throw Error('El servidor no confirmó la cancelación de la reserva.');
 }else if(s.interactionId){
  const response=await request('/interactions/'+s.interactionId+'/cancel',{
   method:'POST',body:{appId:s.appId,storeId:s.storeId,reason:'CANCEL'},accessKey:s.accessKey});
  if(response.status!=='CANCELLED')throw Error('El servidor no confirmó la cancelación.');
 }
 s.stage='CANCELLED';return saveWebSession(s);
}
export async function sendWebOrderMessage(s:B3WebSession,text:string):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||!s.interactionId||
  !['APPROVED','PAYMENT_PENDING','AWAITING_VERIFICATION','CONFIRMED'].includes(s.stage))
  throw Error('El chat de este pedido no está habilitado.');
 const bodyText=text.trim();
 if(!bodyText||bodyText.length>8000)throw Error('Ingresa un mensaje válido.');
 const key=uid();
 const response=await request('/interactions/'+s.interactionId+'/message',{
  method:'POST',body:{appId:s.appId,storeId:s.storeId,type:'TEXT',text:bodyText},
  accessKey:s.accessKey,idempotencyKey:key});
 if(response.delivered!==true||response.type!=='TEXT')throw Error('El mensaje no fue confirmado.');
 s.outgoing=[...(s.outgoing||[]),{id:key,text:bodyText,createdAt:new Date().toISOString()}].slice(-100);
 return saveWebSession(s);
}
export async function sendWebOrderImage(s:B3WebSession,file:File,key:string):Promise<B3WebSession>{
 ensureEnabled();
 if(s.kind!=='immediate'||!s.interactionId||s.communicationClosed||!['APPROVED','PAYMENT_PENDING','AWAITING_VERIFICATION','CONFIRMED'].includes(s.stage))throw Error('El chat no está habilitado.');
 if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<12||file.size>5*1024*1024)throw Error('Selecciona una imagen JPG, PNG o WebP de hasta 5 MB.');
 const params=new URLSearchParams({appId:s.appId,storeId:s.storeId});
 const response=await request('/interactions/'+s.interactionId+'/chat-image?'+params,{method:'POST',raw:file,contentType:'application/octet-stream',chatImage:true,accessKey:s.accessKey,idempotencyKey:key,signal:AbortSignal.timeout(55000)});
 if(response.interactionId!==s.interactionId||response.delivered!==true||response.type!=='IMAGE'||typeof response.messageId!=='string'||typeof response.imageId!=='string')throw Error('No se confirmó el envío de la imagen.');
 const current=readWebOrder(s.createKey);
 if(current?.interactionId===s.interactionId)Object.assign(s,current);
 const media=typeof response.imageUrl==='string'&&/^https:\/\/integrador\.integra-b2g\.com\/api\/v1\/mobile\/chat-images\/[0-9a-f-]{36}\?s=[0-9a-f]{64}$/i.test(response.imageUrl)?response.imageUrl:undefined;
 if(!(s.outgoing||[]).some(m=>m.id===key))s.outgoing=[...(s.outgoing||[]),{id:key,text:'Imagen adjunta',createdAt:new Date().toISOString(),imageUrl:media}].slice(-100);
 return saveWebSession(s);
}
const deliveredClosesInFlight=new Map<string,Promise<B3WebSession>>();
export async function closeDeliveredWebOrder(s:B3WebSession):Promise<B3WebSession>{
 if(!s.interactionId||s.kind!=='immediate'||s.stage!=='CONFIRMED')throw Error('El pedido no está confirmado.');
 const latest=readWebOrder(s.createKey);
 if(latest?.interactionId===s.interactionId&&latest.stage==='DELIVERED'&&latest.communicationClosed)return Object.assign(s,latest);
 const delivered=(s.messages||[]).some(m=>['entregado','pedido entregado'].includes(
  m.text.toLocaleLowerCase('es-PE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!]+$/,'').trim()));
 if(!delivered)throw Error('El agente todavía no confirmó la entrega.');
 const id=s.interactionId;
 const existing=deliveredClosesInFlight.get(id);
 if(existing)return Object.assign(s,await existing);
 const pending=(async()=>{
  const result=await request('/interactions/'+id+'/communication-close',{
   method:'POST',body:{appId:s.appId,storeId:s.storeId,reason:'ORDER_DELIVERED'},
   accessKey:s.accessKey,signal:AbortSignal.timeout(12000)});
  if(result.interactionId!==id||result.communicationStatus!=='CLOSED')throw Error('Cierre de entrega pendiente de confirmación.');
  const current=readWebOrder(s.createKey);
  Object.assign(s,current?.interactionId===id?current:s,{communicationClosed:true,stage:'DELIVERED'});
  return saveWebSession(s);
 })();
 deliveredClosesInFlight.set(id,pending);
 try{return await pending;}finally{deliveredClosesInFlight.delete(id);}
}

export function deliveryProgress(s:B3WebSession){
 if(s.stage==='DELIVERED')return 3;
 if(s.stage!=='CONFIRMED')return 0;
 let progress=1;
 for(const m of s.messages||[]){
  const t=m.text.toLocaleLowerCase('es-PE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!]+$/,'').trim();
  if(['en preparacion','preparacion','preparando','pedido en preparacion'].includes(t))progress=Math.max(progress,2);
  if(['en despacho','despacho','despachado','en camino','listo para recoger','pedido listo para recoger','listo para recojo','pedido listo para recojo','salio a reparto','pedido en despacho'].includes(t))progress=Math.max(progress,2.5);
 }
 return progress;
}
export async function submitDeliveredSurvey(s:B3WebSession,rating:number,tags:string[],comment:string){
 if(s.stage!=='DELIVERED'||!s.communicationClosed||!s.interactionId)throw Error('La entrega aún no está confirmada.');
 const result=await request('/orders/'+s.interactionId+'/survey',{method:'POST',accessKey:s.accessKey,idempotencyKey:s.createKey,body:{appId:s.appId,storeId:s.storeId,rating,tags,comment}});
 if(result.stored!==true||result.interactionId!==s.interactionId)throw Error('No se confirmó el registro de tu encuesta.');
}
