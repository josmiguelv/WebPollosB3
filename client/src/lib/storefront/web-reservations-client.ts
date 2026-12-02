import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';
import { validatePublishedCart, splitCustomerName } from './web-order-flow';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import { isWebOrderingEnabled } from './web-qa-config';
import { getB3MobileApiBase } from './api-base';
import { canReserveAt, storeModeEnabled, reservationTime } from './store-reception';
import { loadMobileConfig } from './mobile-config';
import { checkStoreAgent } from './web-checkout-validation';
import type { B3Mode, B3Method, B3WebSession, B3Stage } from './web-commerce-client';
import { readWebSession, saveWebSession, hasActiveWebSession } from './web-commerce-client';

export type ReservationQuote = {
 storeId:string;storeName:string;revision:number;mode:B3Mode;
 date:string;time:string;deliveryFeePen:number;paymentMethods:B3Method[];
 preparationMinutes:number;provisional:true;
};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function root(){return import.meta.env.DEV||import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY==='true'?'/b3-mobile-api':getB3MobileApiBase();}
function enabled(){if(!isWebOrderingEnabled())throw Error('Los pedidos web no están habilitados.');}
async function api(path:string,method:'GET'|'POST',body?:unknown,access?:string,key?:string){
 const headers:Record<string,string>={Accept:'application/json'};
 if(body!==undefined)headers['Content-Type']='application/json';
 if(access)headers['X-Order-Access-Key']=access;
 if(key)headers['Idempotency-Key']=key;
 let response:Response;
 try{response=await fetch(root()+path,{method,headers,credentials:'omit',cache:'no-store',redirect:'error',
  body:body===undefined?undefined:JSON.stringify(body)});}
 catch{throw Error('No se pudo confirmar la operación. Conservamos el identificador para recuperarla.');}
 const result:unknown=await response.json().catch(()=>null);
 if(!response.ok){
  const error=result&&typeof result==='object'&&'error' in result?String(result.error):'Solicitud no disponible';
  throw Error(error+' (HTTP '+response.status+').');
 }
 if(!result||typeof result!=='object'||Array.isArray(result))throw Error('Respuesta de reserva incompleta.');
 return result as Record<string,unknown>;
}
function normalize(input:Record<string,unknown>,data:B3Catalog,mode:B3Mode,date:string,time:string){
 const fee=Number(input.deliveryFeePen);
 const storeId=String(input.storeId||'');
 if(input.revision!==data.revision||!data.stores.some(x=>x.id===storeId&&x.available!==false)||
  input.mode!==mode||input.date!==date||input.time!==time||
  !Number.isFinite(fee)||fee<0||!Array.isArray(input.paymentMethods))
  throw Error('La reserva no coincide con la carta publicada o su horario.');
 return {
  storeId,storeName:typeof input.storeName==='string'?input.storeName:storeId,
  revision:data.revision!,mode,date,time,deliveryFeePen:fee,
  paymentMethods:input.paymentMethods.filter((x):x is B3Method=>
   typeof x==='string'&&['yape','plin','cash','card'].includes(x)),
  preparationMinutes:typeof input.preparationMinutes==='number'?input.preparationMinutes:0,
  provisional:true as const,
 };
}
export async function quoteWebReservation(input:{
 data:B3Catalog;cart:CartItem[];mode:B3Mode;date:string;time:string;
 storeId?:string;coords?:{latitude:number;longitude:number}|null;
 address?:string;district?:string;reference?:string;
}):Promise<ReservationQuote>{
 validatePublishedCart(input.data,input.cart);
 const live=await loadMobileConfig();
 if(live.revision!==input.data.revision)throw Error('La carta cambió. Recarga y revisa tu carrito.');
 const at=reservationTime(input.date,input.time);
 if(!Number.isFinite(at)||at<=Date.now())
  throw Error('Indica una fecha y hora válidas.');
 const body:Record<string,unknown>={
  appId:POLLOS_B3_APP_ID,catalogRevision:input.data.revision,mode:input.mode,
  date:input.date,time:input.time,
 };
 if(input.mode==='pickup'){
  if(!input.storeId||!UUID.test(input.storeId))throw Error('Selecciona una sede para recojo.');
  const store=live.stores.find(s=>s.id===input.storeId);
  if(!store||!storeModeEnabled(store,'pickup')||!canReserveAt(store,input.date,input.time))throw Error('La sede no admite recojo para esa fecha y hora.');
  body.storeId=input.storeId;
 }else{
  const c=input.coords;
  if(!c||!Number.isFinite(c.latitude)||!Number.isFinite(c.longitude)||
    !input.address?.trim()||!input.district?.trim())
   throw Error('Para programar delivery se necesita dirección y ubicación verificable.');
  Object.assign(body,{latitude:c.latitude,longitude:c.longitude,useGps:true,
    address:input.address.trim(),district:input.district.trim(),
    ...(input.reference?.trim()?{reference:input.reference.trim()}:{})});
 }
 const response=await api('/reservations/quote','POST',body);
 const quote=normalize(response,input.data,input.mode,input.date,input.time);
 const store=live.stores.find(s=>s.id===quote.storeId);
 if(!store||!storeModeEnabled(store,input.mode)||!canReserveAt(store,input.date,input.time)||
    (input.mode==='pickup'&&quote.storeId!==input.storeId)||
    (input.mode==='delivery'&&store.consultOrderAvailability!==true)||
    !await checkStoreAgent(store.id)||!canReserveAt(store,input.date,input.time))
   throw Error('La sede, el horario o el agente ya no están disponibles para la reserva.');
 if(!quote.paymentMethods.some(m=>m!=='card'))throw Error('No hay medios de pago utilizables para la reserva.');
 return quote;
}
export function prepareWebReservation(input:{
 data:B3Catalog;cart:CartItem[];quote:ReservationQuote;mode:B3Mode;
 address?:string;district?:string;reference?:string;coords?:{latitude:number;longitude:number}|null;
 name:string;phone:string;email?:string;
}):B3WebSession{
 enabled();
 if(hasActiveWebSession())throw Error('Ya existe un pedido activo en esta sesión.');
 const checked=validatePublishedCart(input.data,input.cart);
 if(input.quote.revision!==checked.revision||input.quote.mode!==input.mode)
  throw Error('La reserva ya no corresponde a los productos publicados.');
 const {firstName,lastName}=splitCustomerName(input.name);
 const phone=input.phone.trim();
 if(!/^9\d{8}$/.test(phone))throw Error('La reserva requiere un móvil peruano de 9 dígitos.');
 if(input.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email))
  throw Error('Corrige el correo electrónico.');
 const uid=()=>crypto.randomUUID();
 const session:B3WebSession={
  kind:'reservation',stage:'PREPARED',appId:POLLOS_B3_APP_ID,storeId:input.quote.storeId,
  accessKey:uid(),createKey:uid(),formKey:uid(),createdAt:Date.now(),
  customerExternalId:'web_'+uid(),revision:checked.revision,
  items:checked.items.map(item=>({...item,
   imageUrl:input.data.products.find(product=>product.id===item.productId)?.imageUrl})),
  subtotal:checked.subtotal,deliveryFeePen:input.quote.deliveryFeePen,mode:input.mode,
  paymentMethods:input.quote.paymentMethods,
  date:input.quote.date,time:input.quote.time,
  customer:{firstName,lastName,phone,...(input.email?{email:input.email.trim()}: {})},
  ...(input.mode==='delivery'?{address:input.address?.trim(),district:input.district?.trim(),
    reference:input.reference?.trim()}:{}),
  fingerprint:JSON.stringify({mode:input.mode,storeId:input.quote.storeId,date:input.quote.date,
    time:input.quote.time,revision:checked.revision,items:checked.items.map(x=>[x.productId,x.quantity])}),
 };
 if(input.mode==='delivery'){
  if(!input.coords)throw Error('Debes confirmar el punto de delivery.');
  // Only preserve coordinates until the reservation POST is acknowledged.
  (session as B3WebSession & {coordinates?:{latitude:number;longitude:number}}).coordinates=input.coords;
 }
 return saveWebSession(session);
}
// A reservation already has its own payment window. It must never invoke
// the immediate-order interaction/payment-wait endpoint.
export function reservationStage(status:unknown,paymentStatus:unknown):B3Stage|undefined{
 if(status==='AWAITING_PAYMENT')return paymentStatus==='AWAITING_VERIFICATION'||paymentStatus==='DUE_AT_RECEIPT'?'AWAITING_VERIFICATION':'PAYMENT_PENDING';
 if(status==='CONFIRMED'||status==='REJECTED'||status==='CANCELLED'||status==='EXPIRED'||status==='AWAITING_VERIFICATION'||status==='DELIVERED')return status;
 if(status==='CREATING'||status==='FORM_UNCERTAIN')return 'FORM_UNCERTAIN';
 if(status==='AWAITING_AGENT')return 'WAITING_APPROVAL';
 return undefined;
}
export async function submitWebReservation(s:B3WebSession):Promise<B3WebSession>{
 enabled();
 if(s.kind!=='reservation'||!s.date||!s.time)throw Error('La solicitud no corresponde a una reserva.');
 const payload:Record<string,unknown>={
  appId:s.appId,catalogRevision:s.revision,mode:s.mode,date:s.date,time:s.time,
  storeId:s.storeId,
  customerExternalId:s.customerExternalId,
  customer:{...s.customer},
  items:s.items.map(({productId,quantity})=>({productId,quantity})),
 };
 if(s.mode==='delivery'){
  const coordinates=(s as B3WebSession & {coordinates?:{latitude:number;longitude:number}}).coordinates;
  if(!coordinates)throw Error('La posición de entrega no está disponible.');
  Object.assign(payload,{useGps:true,latitude:coordinates.latitude,longitude:coordinates.longitude,
   address:s.address,district:s.district,reference:s.reference||'',
   expectedDeliveryFeePen:Math.round(s.deliveryFeePen*100)});
 }
 s.stage='CREATING';saveWebSession(s);
 const result=await api('/reservations','POST',payload,s.accessKey,s.createKey);
 if(typeof result.id!=='string'||!UUID.test(result.id))
  throw Error('El Integrador no devolvió el identificador de reserva.');
 s.reservationId=result.id;
 delete (s as B3WebSession & {coordinates?:{latitude:number;longitude:number}}).coordinates;
 s.stage=reservationStage(result.status,result.paymentStatus)??'WAITING_APPROVAL';
 if(typeof result.paymentExpiresAt==='string')s.paymentExpiresAt=result.paymentExpiresAt;
 // Retain the original quote and keys for idempotent recovery, not a fabricated order confirmation.
 return saveWebSession(s);
}
export async function pollWebReservation(s:B3WebSession):Promise<B3WebSession>{
 if(s.kind!=='reservation')throw Error('La solicitud no es una reserva.');
 if(!s.reservationId){
  // CREATE can have committed despite a lost HTTP acknowledgement.
  const result=await api('/reservations/by-key/'+s.createKey+'?'+
   new URLSearchParams({appId:s.appId}),'GET',undefined,s.accessKey);
  if(typeof result.id==='string'&&UUID.test(result.id))s.reservationId=result.id;
  else throw Error('Aún no se encontró una reserva confirmada por el servidor.');
 }
 const result=await api('/reservations/'+s.reservationId+'?'+
  new URLSearchParams({appId:s.appId}),'GET',undefined,s.accessKey);
 const next=reservationStage(result.status,result.paymentStatus);
 if(next)s.stage=next;
 if(typeof result.paymentExpiresAt==='string')s.paymentExpiresAt=result.paymentExpiresAt;
 return saveWebSession(s);
}
export async function selectWebReservationPayment(s:B3WebSession,method:B3Method):Promise<B3WebSession>{
 enabled();
 if(s.kind!=='reservation'||!['APPROVED','PAYMENT_PENDING'].includes(s.stage)||!s.reservationId)
  throw Error('La reserva todavía no está aprobada para pagar.');
 if(!s.paymentMethods.includes(method))throw Error('El método no está publicado para esta sede.');
 if(method!=='cash')throw Error('El contrato de reservas todavía no permite enviar y validar comprobantes. No realices pagos anticipados.');
 const result=await api('/reservations/'+s.reservationId+'/payment','POST',
  {appId:s.appId,method},s.accessKey);
 s.paymentMethod=method;
 if(result.status==='CONFIRMED'&&method==='cash')s.stage='CONFIRMED';
 else if(['AWAITING_PAYMENT','AWAITING_VERIFICATION'].includes(String(result.status)))s.stage='AWAITING_VERIFICATION';
 else throw Error('El Integrador no confirmó el estado del pago de la reserva.');
 return saveWebSession(s);
}
