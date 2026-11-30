import { getB3MobileApiBase } from './api-base';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';

/** Browser-specific B3 checkout. Does not use AndroidBridge / WebView / S2S credentials.
 * Every mutation uses an independent persisted idempotency key.
 * Only the Integrador can authorize store, quote, interaction or payment.
 * Feature-gated: calls to mutable endpoints are never made on page load.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid=(value:unknown):value is string=>typeof value==='string'&&UUID.test(value);
const ACTIVE_KEY='b3-web-order-active-v2';
const HISTORY_KEY='b3-web-order-history-v1';
const API=()=>import.meta.env.DEV?'/b3-mobile-api':getB3MobileApiBase();
const now=()=>Date.now();
export const webOrderEnabled=()=>import.meta.env.VITE_B3_WEB_ORDER_ENABLED==='true';
export type GuestMode='delivery'|'pickup';
export type GuestPerson={firstName:string;lastName:string;phone:string;email:string;note:string};
export type GuestDestination={mode:GuestMode;storeId:string;address:string;district:string;reference:string;coordinates?:{latitude:number;longitude:number}};
export type WebQuote={revision:number;storeId:string;storeName:string;mode:GuestMode;deliveryFeePen:number;paymentMethods:string[];paymentOptions?:{method:string;imageUrl?:string|null}[];preparationMinutes?:number|null;distanceSource?:string|null;notice?:string;
  orderAcceptance?:{enabled:boolean;minutes:number|null};paymentTimeEnabled?:boolean;paymentWaitMinutes?:number;};
export type B3GuestStage='CREATING'|'FIRST_FORM_UNCERTAIN'|'FIRST_WAITING'|'PAYMENT_SELECTION'|'RECEIPT_UNCERTAIN'|'PAYMENT_FORM_UNCERTAIN'|'PAYMENT_WAITING'|'CONFIRMED'|'REJECTED'|'CANCELLED';
export type B3GuestOrder={
  requestId:string;firstMessageKey:string;paymentMessageKey:string;interactionId:string|null;stage:B3GuestStage;
  createdAt:number;firstAcknowledgedAt?:number;paymentAcknowledgedAt?:number;
  firstExpiresAt?:string;paymentExpiresAt?:string;
  firstAgentMessageId?:string;firstBaselineIds:string[];paymentBaselineIds:string[];
  form1Acknowledged:boolean;paymentFormAcknowledged:boolean;paymentMethod?:string;receiptUrl?:string;
  quote:WebQuote;cart:{id:string;name:string;qty:number;price:number}[];
  person:GuestPerson;destination:GuestDestination;externalCustomerId:string;
};
export type OrderHistoryItem={code:string;interactionId:string;mode:GuestMode;storeName:string;total:number;confirmedAt:number;paymentMethod:string;status:'CONFIRMED'};
type Json=Record<string,unknown>;
export type B3VerifiedStatus={interactionId:string;storeId:string;status:string;messagesAvailable:boolean;operationalConversationStatus?:string;agentMessages:{id:string;text:string;createdAt:string}[]};
const fail=(message:string)=>{throw Error(message);};
function secureId():string{
  if(!globalThis.crypto?.randomUUID)throw Error('Se requiere HTTPS para iniciar una solicitud segura.');
  return crypto.randomUUID();
}
const validString=(s:string,min=1,max=180)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
export function normalizedPhone(raw:string):string{
  const v=raw.replace(/[\s().-]/g,'').trim();
  const n=/^9\d{8}$/.test(v)?'+51'+v:v.startsWith('51')?'+51'+v.slice(2):v;
  if(!/^\+[1-9]\d{6,14}$/.test(n))throw Error('Ingresa el celular con código de país. Ejemplo: +51 9XXXXXXXX.');
  return n;
}
export function validateGuestPerson(p:GuestPerson):GuestPerson{
  if(!validString(p.firstName,2,60)||!validString(p.lastName,2,60))throw Error('Ingresa nombres y apellidos.');
  if(p.email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)||p.email.length>254))
    throw Error('Corrige el correo electrónico o déjalo vacío.');
  if(p.note&&(!validString(p.note,1,300)))throw Error('Las observaciones superan el límite permitido.');
  return {...p,firstName:p.firstName.trim(),lastName:p.lastName.trim(),phone:normalizedPhone(p.phone),email:p.email.trim()};
}
export function publishedCart(data:B3Catalog,cart:CartItem[]){
  if(!Number.isSafeInteger(data.revision)||!data.revision||data.revision<1)
    throw Error('Actualiza el catálogo oficial antes de iniciar la compra.');
  if(cart.length<1||cart.length>50)throw Error('Selecciona de 1 a 50 productos.');
  const seen=new Set<string>();
  let total=0;
  const rows=cart.map(item=>{
    if(!UUID.test(item.productId)||!Number.isInteger(item.qty)||item.qty<1||item.qty>99)
      throw Error('Un artículo de demostración o su cantidad no es válido para comprar.');
    if(seen.has(item.productId))throw Error('Hay presentaciones repetidas en el carrito.');
    seen.add(item.productId);
    const p=data.products.find(p=>p.id===item.productId&&p.available!==false);
    if(!p||p.id.startsWith('demo-'))throw Error('Un producto dejó de estar publicado. Actualiza tu carrito.');
    if(item.extras.length)throw Error('Todavía no se admiten extras no publicados por el Integrador.');
    const price=p.variants[0]?.price;
    if(typeof price!=='number'||price<=0||!Number.isFinite(price)||Math.abs(price-item.unit)>.001)
      throw Error('El precio del producto cambió. Revisa tu carrito.');
    const cents=Math.round(price*100)*item.qty;
    if(!Number.isSafeInteger(cents)||!Number.isSafeInteger(total+cents))throw Error('Importe fuera de rango.');
    total+=cents;
    return {id:p.id,name:p.name,qty:item.qty,price};
  });
  return {rows,subtotal:total/100,revision:data.revision};
}
export function canCheckout(data:B3Catalog|null,cart:CartItem[]):boolean{
  try{if(!data)return false;publishedCart(data,cart);return true}catch{return false}
}
export function buildFirstForm(order:B3GuestOrder):Json{
  const items=order.cart;const subtotal=items.reduce((n,i)=>n+Math.round(i.price*100)*i.qty,0)/100;
  const amount=(n:number)=>'S/ '+n.toFixed(2);
  if(order.destination.mode==='pickup'){
    const lines=items.map(i=>i.name+' × '+i.qty+' ('+amount(i.price*i.qty)+')').join(' · ');
    const fields=[{variable:'Cliente',value:order.person.firstName+' '+order.person.lastName},
      {variable:'Celular',value:order.person.phone},{variable:'Productos',value:lines},
      {variable:'Subtotal',value:amount(subtotal)},
      {variable:'Tienda de recojo',value:order.quote.storeName},
      {variable:'Modalidad',value:'Retirar ahora'}];
    if(fields.some(f=>!validString(f.value,1,500)))throw Error('Los datos del recojo exceden la extensión permitida.');
    return {title:'VALIDACIÓN DE RECOJO',subtitle:'Confirmar disponibilidad de productos para retiro en tienda',fields};
  }
  const reserved=new Set(['subtotal','dirección y referencia','productos','productos restantes']);
  const used=new Set<string>();
  const fields=items.map(i=>{
    if(!validString(i.name,1,80))throw Error('El producto tiene un nombre inválido.');
    let label=i.name,n=2;
    while(reserved.has(label.toLowerCase())||used.has(label.toLowerCase())){label=i.name+' ('+(n++)+')';if(label.length>80)throw Error('Los productos tienen nombres demasiado largos.');}
    used.add(label.toLowerCase());
    return {variable:label,value:i.qty+' × '+amount(i.price*i.qty)};
  });
  if(fields.length>8)throw Error('Para delivery selecciona hasta ocho productos distintos en un solo pedido.');
  const addr=order.destination;
  const destination=addr.address+', '+addr.district+(addr.reference?' — '+addr.reference:'');
  fields.push({variable:'Subtotal',value:amount(subtotal)},{variable:'Dirección y referencia',value:destination});
  if(fields.some(f=>!validString(f.value,1,500)))throw Error('El FORM supera el límite de 500 caracteres.');
  return {title:'VALIDACIÓN DE PEDIDO',subtitle:'Confirmar disponibilidad para delivery',fields};
}
function ensureEnabled(){if(!webOrderEnabled())throw Error('Los pedidos web aún no están habilitados. La Carta permanece en modo consulta.');}
export function readActiveOrder():B3GuestOrder|null{
  try{
    const raw=sessionStorage.getItem(ACTIVE_KEY);
    if(!raw)return null;
    const a=JSON.parse(raw) as B3GuestOrder;
    if(!a||!UUID.test(a.requestId)||!UUID.test(a.firstMessageKey)||!UUID.test(a.paymentMessageKey)||!UUID.test(a.quote?.storeId))return null;
    return a;
  }catch{return null}
}
export function saveActiveOrder(value:B3GuestOrder|null):void{
  if(value)sessionStorage.setItem(ACTIVE_KEY,JSON.stringify(value));else sessionStorage.removeItem(ACTIVE_KEY);
}
export function readGuestOrders():OrderHistoryItem[]{
  try{
    const v=JSON.parse(sessionStorage.getItem(HISTORY_KEY)||'[]') as unknown;
    return Array.isArray(v)?v.filter(x=>x&&typeof x.code==='string'&&typeof x.confirmedAt==='number').slice(0,30):[];
  }catch{return []}
}
function recordOrder(o:B3GuestOrder){
  if(!o.interactionId)throw Error('No existe interacción confirmada.');
  const row:OrderHistoryItem={code:orderCode(o),interactionId:o.interactionId,mode:o.destination.mode,
    storeName:o.quote.storeName,total:o.cart.reduce((s,i)=>s+i.qty*i.price,0)+o.quote.deliveryFeePen,
    confirmedAt:now(),paymentMethod:o.paymentMethod||'cash',status:'CONFIRMED'};
  const existing=readGuestOrders().filter(x=>x.interactionId!==o.interactionId);
  sessionStorage.setItem(HISTORY_KEY,JSON.stringify([row,...existing].slice(0,30)));
}
export function orderCode(o:B3GuestOrder):string{
  return o.interactionId?'B3-'+o.interactionId.replace(/-/g,'').slice(0,12).toUpperCase():'Pendiente de asignación';
}
export function clearForNextOrder(o:B3GuestOrder):void{
  if(o.stage!=='CONFIRMED')throw Error('El pedido aún no está confirmado.');
  saveActiveOrder(null);
}
export type ApiResponse={status:number;data:Json};
async function api(method:'GET'|'POST',path:string,options:{body?:Json;key?:string;access?:string;bytes?:Blob}={}):Promise<ApiResponse>{
  ensureEnabled();
  const headers:Record<string,string>={'Accept':'application/json'};
  if(options.access)headers['X-Order-Access-Key']=options.access;
  if(options.key)headers['Idempotency-Key']=options.key;
  let body:BodyInit|undefined;
  if(options.bytes){headers['Content-Type']=options.bytes.type;body=options.bytes;}
  else if(method==='POST'){headers['Content-Type']='application/json';body=JSON.stringify(options.body??{});}
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),20000);
  try{
    const r=await fetch(API()+path,{method,headers,body,credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});
    let payload:unknown;try{payload=await r.json()}catch{payload={}};
    return {status:r.status,data:payload&&typeof payload==='object'&&!Array.isArray(payload)?payload as Json:{}};
  }finally{clearTimeout(timeout);}
}
function expect(r:ApiResponse,statuses:number[],message:string):Json{
  if(!statuses.includes(r.status)){
    const e=typeof r.data.error==='string'?r.data.error:message+' (HTTP '+r.status+').';
    const error=Error(e) as Error&{httpStatus?:number};
    error.httpStatus=r.status;throw error;
  }
  return r.data;
}
function binding(o:B3GuestOrder){return 'appId='+encodeURIComponent(POLLOS_B3_APP_ID)+'&storeId='+encodeURIComponent(o.quote.storeId);}
export async function quoteForGuest(data:B3Catalog,cart:CartItem[],dest:GuestDestination):Promise<WebQuote>{
  ensureEnabled();publishedCart(data,cart);
  if(dest.mode==='delivery'&&(!validString(dest.address,6,180)||!validString(dest.district,2,80)))
    throw Error('Completa calle, número y distrito de la dirección de entrega.');
  if(dest.mode==='delivery'&&(!dest.coordinates||!Number.isFinite(dest.coordinates.latitude)||!Number.isFinite(dest.coordinates.longitude)))
    throw Error('Para cotizar delivery necesitamos la ubicación de entrega. Selecciona «Usar mi ubicación» desde la dirección correcta.');
  if(dest.mode==='pickup'&&!UUID.test(dest.storeId))throw Error('Selecciona un local de recojo.');
  const body:Json={appId:POLLOS_B3_APP_ID,mode:dest.mode};
  if(dest.mode==='pickup')body.storeId=dest.storeId;
  else Object.assign(body,{address:dest.address.trim(),district:dest.district.trim(),city:'Lima',country:'Perú',
    latitude:dest.coordinates!.latitude,longitude:dest.coordinates!.longitude,useGps:true});
  const result=expect(await api('POST','/fulfillment/resolve',{body}),[200],'No fue posible cotizar la entrega');
  if(!isUuid(result.storeId)||result.mode!==dest.mode||result.revision!==data.revision||
     !Array.isArray(result.paymentMethods)||typeof result.deliveryFeePen!=='number'||
     !Number.isFinite(result.deliveryFeePen)||result.deliveryFeePen<0)
    throw Error('La cotización no corresponde al catálogo actualizado.');
  const store=data.stores.find(s=>s.id===result.storeId&&s.available!==false&&s.open!==false&&
    (dest.mode==='pickup'?s.pickupEnabled!==false:s.deliveryEnabled!==false));
  if(!store||dest.mode==='pickup'&&dest.storeId!==result.storeId)throw Error('El local seleccionado no está disponible.');
  const methods=result.paymentMethods.filter((m):m is string=>typeof m==='string'&&['yape','plin','cash'].includes(m)&&
    (store.paymentMethods?.[dest.mode]?.includes(m)??false));
  if(!methods.length)throw Error('No hay medios de pago publicados para esta modalidad.');
  const paymentOptions=Array.isArray(result.paymentOptions)?result.paymentOptions.filter(x=>x&&typeof x==='object'&&typeof x.method==='string') as WebQuote['paymentOptions']:[];
  return {revision:data.revision!,storeId:store.id,storeName:store.name,mode:dest.mode,
    deliveryFeePen:result.deliveryFeePen,paymentMethods:methods,paymentOptions,
    preparationMinutes:typeof result.preparationMinutes==='number'?result.preparationMinutes:null,
    distanceSource:typeof result.distanceSource==='string'?result.distanceSource:null,notice:typeof result.notice==='string'?result.notice:undefined,
    orderAcceptance:data.orderAcceptance,paymentTimeEnabled:data.paymentTimeEnabled,
    paymentWaitMinutes:data.paymentWaitMinutes};
}
function createPayload(o:B3GuestOrder):Json {
  const customer=o.person;
  return {appId:POLLOS_B3_APP_ID,storeId:o.quote.storeId,catalogRevision:o.quote.revision,
    customerExternalId:o.externalCustomerId,
    items:o.cart.map(x=>({productId:x.id,quantity:x.qty})),
    customer:{firstName:customer.firstName,lastName:customer.lastName,phone:customer.phone,
      ...(customer.email?{email:customer.email}:{})}};
}
async function sendCreationOnce(o:B3GuestOrder):Promise<B3GuestOrder> {
  if(o.stage!=='CREATING'||o.interactionId!==null)
    throw Error('No se puede iniciar una segunda creación para esta solicitud.');
  const r=expect(await api('POST','/interactions',{body:createPayload(o),key:o.requestId}),[200,201],
    'No se pudo recuperar la solicitud inicial');
  if(!isUuid(r.interactionId)||r.storeId!==o.quote.storeId||
    !['PENDING','ACCEPTED'].includes(String(r.status)))
    throw Error('No recibimos una interacción válida del Integrador.');
  o.interactionId=r.interactionId;
  o.stage='FIRST_FORM_UNCERTAIN';
  saveActiveOrder(o);
  return submitFirstForm(o);
}
/** Only a creation with an UNCERTAIN ACK is safe to replay using the EXACT
 * same idempotency key and payload. Never replay a FORM without evidence.
 */
export async function resumeGuestCreation(o:B3GuestOrder):Promise<B3GuestOrder> {
  ensureEnabled();
  const current=readActiveOrder();
  if(!current||current.requestId!==o.requestId||current.stage!=='CREATING'||current.interactionId)
    throw Error('No hay una creación pendiente que pueda recuperarse.');
  return sendCreationOnce(current);
}
export function clearClosedOrder(o:B3GuestOrder):void{
  const current=readActiveOrder();
  if(!current||current.requestId!==o.requestId||!['REJECTED','CANCELLED'].includes(current.stage))
    throw Error('La solicitud todavía no está cerrada.');
  saveActiveOrder(null);
}
export async function newGuestOrder(data:B3Catalog,cart:CartItem[],dest:GuestDestination,person:GuestPerson):Promise<B3GuestOrder>{
  ensureEnabled();
  const pending=readActiveOrder();
  if(pending&&!['CONFIRMED','REJECTED','CANCELLED'].includes(pending.stage))throw Error('Tienes una solicitud en curso. Retómala o cancélala antes de crear otra.');
  const customer=validateGuestPerson(person);
  const {rows}=publishedCart(data,cart);
  if(data.orderAcceptance?.enabled===false)
    throw Error('La sede tiene habilitada la aceptación automática. Este modo aún requiere validación para la web.');
  const quote=await quoteForGuest(data,cart,dest);
  const store=data.stores.find(s=>s.id===quote.storeId)!;
  if(store.consultOrderAvailability===true){
    const r=expect(await api('GET','/stores/'+quote.storeId+'/agent-availability?appId='+encodeURIComponent(POLLOS_B3_APP_ID)),[200],'Disponibilidad no confirmada');
    if(r.status!=='AVAILABLE'||r.available!==true||r.storeId!==quote.storeId)
      throw Error('No hay un asesor disponible para confirmar este pedido en este momento.');
  }
  const o:B3GuestOrder={requestId:secureId(),firstMessageKey:secureId(),paymentMessageKey:secureId(),
    interactionId:null,stage:'CREATING',createdAt:now(),firstBaselineIds:[],paymentBaselineIds:[],
    form1Acknowledged:false,paymentFormAcknowledged:false,quote,cart:rows,person:customer,destination:dest,
    externalCustomerId:'web:'+secureId()};
  saveActiveOrder(o);
  // The request is already persisted. A network timeout can recover only with
  // its same UUID and immutable payload, never by creating a new order.
  return sendCreationOnce(o);
}
export async function submitFirstForm(o:B3GuestOrder):Promise<B3GuestOrder>{
  if(!o.interactionId)throw Error('La creación de la solicitud aún no fue confirmada.');
  if(o.form1Acknowledged)return o;
  const form=buildFirstForm(o);
  // Persist before POST: uncertain network results must NEVER be sent a second time blindly.
  o.stage='FIRST_FORM_UNCERTAIN';saveActiveOrder(o);
  const r=expect(await api('POST','/interactions/'+o.interactionId+'/message',{
    body:{appId:POLLOS_B3_APP_ID,storeId:o.quote.storeId,type:'FORM',form},
    access:o.requestId,key:o.firstMessageKey,
  }),[200],'El servidor no confirmó la entrega del primer formulario');
  if(r.delivered!==true||r.type!=='FORM'||r.interactionId!==o.interactionId||!isUuid(r.messageId))
    throw Error('La entrega del formulario no quedó confirmada. No lo reenvíes automáticamente.');
  o.form1Acknowledged=true;o.firstAcknowledgedAt=now();
  const firstMinutes=o.quote.orderAcceptance?.minutes;
  if(o.quote.orderAcceptance?.enabled===true&&Number.isInteger(firstMinutes)&&firstMinutes!>0)
    o.firstExpiresAt=new Date(o.firstAcknowledgedAt+firstMinutes!*60000).toISOString();
  o.stage='FIRST_WAITING';saveActiveOrder(o);
  return o;
}
export function agentDecision(messages:B3VerifiedStatus['agentMessages'],excludeIds:string[]=[]):{value:'ACCEPTED'|'REJECTED'|null;id?:string}{
  const exclude=new Set(excludeIds);
  const normalized=(s:string)=>s.normalize('NFKC').trim().toLocaleLowerCase('es-PE').replace(/[.!]+$/g,'').trim();
  // Prioritize newest verified outbound response; ordinary chat never approves a sale.
  for(const m of messages.slice().reverse()){
    if(exclude.has(m.id))continue;
    const text=normalized(m.text);
    if(['aceptar','acepto','aceptado','aceptada'].includes(text))return {value:'ACCEPTED',id:m.id};
    if(['rechazar','rechazado','rechazada'].includes(text))return {value:'REJECTED',id:m.id};
  }
  return {value:null};
}
export async function verifiedStatus(o:B3GuestOrder):Promise<B3VerifiedStatus>{
  if(!o.interactionId)throw Error('La solicitud no tiene seguimiento confirmado.');
  const res=expect(await api('GET','/interactions/'+o.interactionId+'/status?'+binding(o),{access:o.requestId}),
    [200],'No fue posible verificar la respuesta del asesor');
  if(res.interactionId!==o.interactionId||res.storeId!==o.quote.storeId||
    !Array.isArray(res.agentMessages)||res.agentMessages.length>100||
    res.agentMessages.some((m:Json)=>!m||!isUuid(m.id)||typeof m.text!=='string'))
    throw Error('El servidor devolvió un estado incompatible con este pedido.');
  return res as unknown as B3VerifiedStatus;
}
export async function checkFirstDecision(o:B3GuestOrder):Promise<B3GuestOrder>{
  if(o.stage!=='FIRST_WAITING')return o;
  const data=await verifiedStatus(o);
  if(['EXPIRED','REJECTED','CANCELLED'].includes(data.status)){
    o.stage='REJECTED';saveActiveOrder(o);return o;
  }
  if(data.messagesAvailable!==true)return o;
  const reply=agentDecision(data.agentMessages);
  if(reply.value==='REJECTED'){o.stage='REJECTED';saveActiveOrder(o);return o;}
  if(reply.value==='ACCEPTED'){
    o.firstAgentMessageId=reply.id;
    o.firstBaselineIds=data.agentMessages.map(m=>m.id);
    o.stage='PAYMENT_SELECTION';saveActiveOrder(o);
    return o;
  }
  if(['RESOLVED','CLOSED'].includes(data.operationalConversationStatus??'')){o.stage='REJECTED';saveActiveOrder(o);}
  return o;
}
export function signedReceiptImage(value:string):boolean{
  try{
    const u=new URL(value);
    return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&
      /^\/api\/v1\/mobile\/payment-receipts\/images\/[0-9a-f-]{36}$/.test(u.pathname)&&
      /^\?s=[0-9a-f]{64}$/i.test(u.search);
  }catch{return false}
}
export async function uploadReceipt(o:B3GuestOrder,file:File):Promise<string>{
  if(!o.interactionId)throw Error('Falta el identificador del pedido.');
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<12||file.size>4*1024*1024)
    throw Error('Selecciona un JPG, PNG o WebP válido de hasta 4 MB.');
  if(o.receiptUrl&&signedReceiptImage(o.receiptUrl))return o.receiptUrl;
  if(o.stage!=='PAYMENT_SELECTION')throw Error('No se puede subir un comprobante en este estado.');
  // Upload is NOT idempotent on the current backend. Mark uncertainty before
  // network I/O; never upload the same receipt blindly after a timeout.
  o.stage='RECEIPT_UNCERTAIN';saveActiveOrder(o);
  const r=expect(await api('POST','/interactions/'+o.interactionId+'/payment-receipt/upload?'+binding(o),{
    bytes:file,access:o.requestId,
  }),[201],'No se pudo subir el comprobante');
  if(typeof r.imageUrl!=='string'||!signedReceiptImage(r.imageUrl))
    throw Error('El servidor no confirmó una URL firmada de comprobante.');
  o.receiptUrl=r.imageUrl;
  o.stage='PAYMENT_SELECTION';saveActiveOrder(o);
  return r.imageUrl;
}
export function paymentForm(o:B3GuestOrder,method:string,cashAmount:number):Json{
  if(!o.interactionId)throw Error('Falta número de pedido.');
  const totalItems=o.cart.reduce((n,i)=>n+Math.round(i.price*100)*i.qty,0)/100;
  const due=totalItems+o.quote.deliveryFeePen;
  const money=(v:number)=>'S/ '+v.toFixed(2);
  const fields=[{variable:'N.º de pedido',value:orderCode(o)},
    {variable:'Pedido',value:o.cart.map(x=>x.name+' x'+x.qty).join(', ')},
    {variable:'Subtotal',value:money(totalItems)}];
  let title:string,subtitle:string;
  if(o.destination.mode==='pickup'){
    fields.push({variable:'Tienda de recojo',value:o.quote.storeName},
      {variable:'Modalidad',value:'Retirar ahora'},{variable:'Total',value:money(due)});
    title=method==='cash'?'PAGO RECOJO - EFECTIVO':'PAGO RECOJO - '+method.toUpperCase();
    subtitle=method==='cash'?'Confirmar pago en efectivo al retirar':'Comprobante adjunto';
  }else{
    fields.push({variable:'Delivery',value:money(o.quote.deliveryFeePen)},
      {variable:'Dirección',value:o.destination.address+', '+o.destination.district},
      {variable:'Total',value:money(due)});
    title=method==='cash'?'PAGO AL RECIBIR':'PAGO REALIZADO - '+method.toUpperCase();
    subtitle=method==='cash'?'Confirmar pedido con pago en efectivo':'Comprobante adjunto';
  }
  if(method==='cash'){
    if(!Number.isFinite(cashAmount)||cashAmount+0.001<due)
      throw Error('Ingresa un monto en efectivo igual o mayor al total.');
    fields.push({variable:'Paga con',value:money(cashAmount)},
      {variable:'Vuelto',value:money(Math.max(0,cashAmount-due))});
  }else if(!['yape','plin'].includes(method)||!o.receiptUrl||!signedReceiptImage(o.receiptUrl))
    throw Error('Adjunta el comprobante de pago autorizado antes de continuar.');
  if(fields.length>10||fields.some(x=>!validString(x.value,1,500)))
    throw Error('El comprobante contiene información demasiado extensa.');
  return {title,subtitle,...(method==='cash'?{}:{imageUrl:o.receiptUrl}),fields};
}
export async function sendPaymentForm(o:B3GuestOrder,method:string,cashAmount:number):Promise<B3GuestOrder>{
  if(o.stage!=='PAYMENT_SELECTION'||!o.interactionId)throw Error('El pedido aún no ha sido aceptado.');
  if(!o.quote.paymentMethods.includes(method))throw Error('El método de pago no está habilitado en esta sede.');
  const form=paymentForm(o,method,cashAmount);
  // Capture baseline BEFORE sending second FORM so initial "Aceptar" cannot validate payment.
  const data=await verifiedStatus(o);
  if(data.messagesAvailable!==true)throw Error('No se puede verificar el historial anterior al pago. Intenta actualizarlo.');
  o.paymentBaselineIds=data.agentMessages.map(x=>x.id);
  o.paymentMethod=method;o.stage='PAYMENT_FORM_UNCERTAIN';
  saveActiveOrder(o);
  const path='/interactions/'+o.interactionId+(method==='cash'||o.destination.mode==='pickup'?'/message':'/payment-receipt');
  const body=method==='cash'||o.destination.mode==='pickup'?
    {appId:POLLOS_B3_APP_ID,storeId:o.quote.storeId,type:'FORM',form}:
    {appId:POLLOS_B3_APP_ID,storeId:o.quote.storeId,form};
  const r=expect(await api('POST',path,{body,access:o.requestId,key:o.paymentMessageKey}),[200],
    'No se pudo confirmar el formulario de pago');
  if(r.interactionId!==o.interactionId||r.delivered!==true||r.type!=='FORM'||!isUuid(r.messageId))
    throw Error('El formulario de pago tiene un resultado incierto. No se reenviará automáticamente.');
  o.paymentFormAcknowledged=true;o.paymentAcknowledgedAt=now();
  if(o.quote.paymentTimeEnabled===true&&Number.isInteger(o.quote.paymentWaitMinutes)&&
     o.quote.paymentWaitMinutes!>0)
    o.paymentExpiresAt=new Date(o.paymentAcknowledgedAt+o.quote.paymentWaitMinutes!*60000).toISOString();
  o.stage='PAYMENT_WAITING';saveActiveOrder(o);
  return o;
}
export async function checkPaymentDecision(o:B3GuestOrder):Promise<B3GuestOrder>{
  if(o.stage!=='PAYMENT_WAITING')return o;
  const status=await verifiedStatus(o);
  if(['EXPIRED','REJECTED','CANCELLED'].includes(status.status)){o.stage='REJECTED';saveActiveOrder(o);return o;}
  if(status.messagesAvailable!==true)return o;
  const result=agentDecision(status.agentMessages,o.paymentBaselineIds);
  if(result.value==='REJECTED'){o.stage='REJECTED';saveActiveOrder(o);return o;}
  if(result.value==='ACCEPTED'){
    o.stage='CONFIRMED';saveActiveOrder(o);recordOrder(o);
  }
  return o;
}
export async function cancelGuestOrder(o:B3GuestOrder):Promise<B3GuestOrder>{
  if(!o.interactionId)
    throw Error('Aún no sabemos si el Integrador creó esta solicitud. Recupérala con la misma clave antes de cancelarla.');
  if(['CONFIRMED','REJECTED','CANCELLED'].includes(o.stage))return o;
  const r=expect(await api('POST','/interactions/'+o.interactionId+'/cancel',{
    body:{appId:POLLOS_B3_APP_ID,storeId:o.quote.storeId,reason:'CANCEL'},access:o.requestId,
  }),[200],'No fue posible confirmar la cancelación');
  if(r.status!=='CANCELLED')throw Error('El servidor no confirmó la cancelación.');
  o.stage='CANCELLED';saveActiveOrder(o);return o;
}
