import { checkoutPollingKeys, historyPollingKeys, notifyPollingOwnership } from './GlobalOrderTracking';
import { B3DeliveredSurvey } from './B3DeliveredSurvey';
import { WEB_ORDERS_CHANGED, deliveryProgress } from '@/lib/storefront/web-commerce-client';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCw, ShieldCheck, ShoppingBag, Clock3, MessageCircle, CheckCircle2 } from 'lucide-react';
import { soles } from '@/lib/storefront/catalog';
import { SiteLink } from '@/lib/navigation';
import { readWebSession, readWebOrderHistory, pollImmediateWebOrder, closeDeliveredWebOrder, readWebPaymentWindow,
  listWebOrders, isTrackableWebOrder,
  type B3WebSession } from '@/lib/storefront/web-commerce-client';
import { pollWebReservation } from '@/lib/storefront/web-reservations-client';
import { publicOrderCode } from '@/lib/storefront/scheduled-order-forms';

import { PickupDirections } from './CartaCompra';
import { loadMobileConfig } from '@/lib/storefront/mobile-config';
import type { B3Store } from '@/lib/storefront/catalog';

const stateText:Record<string,string>={
 PREPARED:'Preparando solicitud',CREATING:'Registro en curso',
 FORM_UNCERTAIN:'Formularios pendientes de verificar',
 WAITING_APPROVAL:'Esperando respuesta del agente',APPROVED:'Aceptado por el agente',
 PAYMENT_PENDING:'Pago pendiente',PAYMENT_UNCERTAIN:'Verificando recepción del pago',
 AWAITING_VERIFICATION:'Pago pendiente de validación',CONFIRMED:'Pedido confirmado',DELIVERED:'Pedido entregado',
 REJECTED:'Rechazado',CANCELLED:'Cancelado',EXPIRED:'Vencido',
};
function displayCode(s:B3WebSession){
 const code=publicOrderCode(s);
 return code?'Pedido '+code:'Solicitud en proceso';
}
export const isTrackableOrder=isTrackableWebOrder;
function deadlineFor(s:B3WebSession){
 const raw=s.stage==='WAITING_APPROVAL'?s.approvalDeadlineAt:s.stage==='PAYMENT_PENDING'?s.paymentExpiresAt:null;
 const deadline=raw?Date.parse(raw):NaN;
 return Number.isFinite(deadline)?deadline:null;
}
type OrdersProps={compact?:boolean;storeName?:(id:string)=>string;onResume?:(key:string,chat:boolean)=>void;onCountChange?:(count:number)=>void;onBusyChange?:(busy:boolean)=>void};
export function WebOrdersLive({compact=false,storeName,onResume,onCountChange,onBusyChange}:OrdersProps={}){
 const [current,setCurrent]=useState<B3WebSession|null>(()=>readWebSession());
 const [history,setHistory]=useState<B3WebSession[]>(()=>readWebOrderHistory());
 const [directionStores,setDirectionStores]=useState<B3Store[]>([]);
 useEffect(()=>{
  const controller=new AbortController();
  void loadMobileConfig(controller.signal).then(data=>{if(!controller.signal.aborted)setDirectionStores(data.stores);}).catch(()=>{});
  return ()=>controller.abort();
 },[]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [clock,setClock]=useState(Date.now());
 const refreshing=useRef(false);
 const mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
 const refresh=async()=>{
  if(refreshing.current)return;
  refreshing.current=true;setBusy(true);onBusyChange?.(true);setError('');
  try{
   const active=listWebOrders().filter(isTrackableOrder);
   let failed=false;
   // Sequential, scoped polls prevent requests for different orders from sharing keys.
   for(const order of active){
    if(!mounted.current)break;
    if(!order.interactionId&&!order.reservationId)continue;
    if(checkoutPollingKeys.has(order.createKey)||historyPollingKeys.has(order.createKey))continue;
    historyPollingKeys.add(order.createKey);
    try{
     const result=order.kind==='reservation'?await pollWebReservation(order):await pollImmediateWebOrder(order);
     if(checkoutPollingKeys.has(order.createKey))continue;
     if(result.kind==='immediate'&&result.stage==='CONFIRMED'&&!result.communicationClosed&&
        result.messages?.some(m=>['entregado','pedido entregado'].includes(m.text.toLocaleLowerCase('es-PE').trim().replace(/[.!]+$/,'').trim()))){
      try{await closeDeliveredWebOrder(result);}catch{failed=true;}
     }
     if(result.kind==='immediate'&&result.stage==='PAYMENT_PENDING')await readWebPaymentWindow(result);
    }catch{failed=true;}finally{historyPollingKeys.delete(order.createKey);notifyPollingOwnership();}
   }
   if(mounted.current){
    setCurrent(readWebSession());setHistory(readWebOrderHistory());
    onCountChange?.(listWebOrders().filter(isTrackableOrder).length);
    if(failed)setError('No se pudo actualizar algún pedido. Mostramos su último estado guardado.');
   }
  }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'No se pudo actualizar el pedido.');}
  finally{refreshing.current=false;if(mounted.current){setBusy(false);onBusyChange?.(false);}}
 };
 useEffect(()=>{
  const sync=()=>{setCurrent(readWebSession());setHistory(readWebOrderHistory());onCountChange?.(listWebOrders().filter(isTrackableOrder).length);};
  window.addEventListener(WEB_ORDERS_CHANGED,sync);sync();
  return ()=>window.removeEventListener(WEB_ORDERS_CHANGED,sync);
 },[onCountChange]);
 const hasDeadline=compact&&[...(current?[current]:[]),...history].some(s=>isTrackableOrder(s)&&deadlineFor(s)!==null);
 useEffect(()=>{
  if(!hasDeadline)return;
  setClock(Date.now());
  const tick=window.setInterval(()=>setClock(Date.now()),1000);
  return ()=>window.clearInterval(tick);
 },[hasDeadline]);
 const all=[
  ...(current?[current]:[]),
  ...history.filter(h=>h.createKey!==current?.createKey),
 ];
 return <div className={compact?"b3-tracking-list":"commercial-checkout-card"}>
  {!compact&&<><span className="commercial-kicker">PEDIDOS DE ESTA SESIÓN</span><p>Mostramos únicamente los pedidos que este navegador puede consultar de forma autorizada. No inventamos estados ni historial.</p></>}
  {compact&&<p className="b3-tracking-caption">Seguimiento y pedidos de esta sesión.</p>}
  <button type="button" className={compact?"b3-tracking-refresh":"commercial-button commercial-button--red"} onClick={()=>void refresh()} disabled={busy}>
   <RefreshCw size={17}/>{busy?'Consultando…':'Actualizar estado'}
  </button>
  {error&&<p role="alert">{error}</p>}
  {!all.length&&<div className="commercial-cart-empty"><ShoppingBag size={34}/>
   <h3>Aún no hay pedidos en esta sesión.</h3>
   {!compact&&<SiteLink to="/carta" className="commercial-button commercial-button--red">EXPLORAR LA CARTA <ArrowRight size={16}/></SiteLink>}
  </div>}
  {all.map(s=>{
   const trackable=isTrackableOrder(s);
   const live=trackable;
   const deadline=deadlineFor(s);
   const remaining=deadline===null?null:Math.max(0,Math.ceil((deadline-clock)/1000));
   const confirmed=s.kind==='immediate'&&['CONFIRMED','DELIVERED'].includes(s.stage)&&s.paymentFormSent===true;
   const approvalVerified=s.kind==='immediate'?!!s.approvalMessageId:['PAYMENT_PENDING','AWAITING_VERIFICATION','CONFIRMED','DELIVERED'].includes(s.stage);
   const fulfillment=deliveryProgress(s);
   const progress=fulfillment>0?[{label:'Pedido confirmado',done:true},{label:'En preparación',done:fulfillment>=2},{label:s.mode==='pickup'?'Listo para recoger':'En camino',done:fulfillment>=2.5},{label:'Entregado',done:fulfillment===3}]:[{label:'Solicitud',done:!!s.firstFormSent||approvalVerified},{label:'Local',done:approvalVerified},{label:'Confirmación',done:confirmed},{label:'Entrega',done:s.stage==='DELIVERED'}];
   return <article className={compact?"b3-tracking-order":"commercial-order-line"} key={s.createKey}>
   <div className="commercial-order-monogram">{s.items.find(x=>x.imageUrl)?.imageUrl?
     <img src={s.items.find(x=>x.imageUrl)!.imageUrl} alt="" loading="lazy"
       style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:10}}/>:
     <ShieldCheck size={20}/>}</div>
   <div><h3>{s.date||s.kind==='reservation'?'Reserva programada':'Pedido inmediato'}</h3>
    <p>{displayCode(s)}</p>
    {compact&&<p className="b3-tracking-location">{s.mode==='pickup'?'Recojo':'Delivery'}{storeName?' · '+storeName(s.storeId):''}</p>}
    <p><strong>{s.kind==='reservation'&&s.stage==='CONFIRMED'?'Reserva registrada · pago sin confirmación verificada':stateText[s.stage]||'Estado pendiente de consulta'}</strong></p>
    {s.kind==='reservation'&&s.stage==='CONFIRMED'&&<p>Segundo formulario no verificado. Consulta con el agente.</p>}
    {s.kind==='immediate'&&s.stage==='CONFIRMED'&&s.paymentMethod==='cash'&&<p>Efectivo pendiente de cobro al recibir.</p>}
    {s.date&&s.time&&<p>{s.date} · {s.time}</p>}
    <small>{s.items.map(x=>x.quantity+' × '+x.name).join(' · ')}</small>
    {compact&&live&&remaining!==null&&<p className="b3-tracking-time"><Clock3 size={16}/>{remaining===0?'Plazo finalizado · verificando estado':(s.stage==='WAITING_APPROVAL'?'Aceptación: ':'Pago: ')+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}</p>}
    {s.mode==='pickup'&&confirmed&&s.stage==='CONFIRMED'&&<PickupDirections store={directionStores.find(store=>store.id===s.storeId)}/>}
    {compact&&confirmed&&<p className="b3-tracking-confirmed"><CheckCircle2 size={16}/> Confirmado por el agente</p>}
    {compact&&s.kind==='immediate'&&!['REJECTED','CANCELLED','EXPIRED'].includes(s.stage)&&<ol className="b3-tracking-progress" aria-label="Progreso del pedido">{progress.map(x=><li key={x.label} data-done={x.done}><span aria-hidden="true">{x.done?<CheckCircle2 size={16}/>:<Clock3 size={16}/>}</span><span>{x.label}<small>{x.done?'Confirmado':'Pendiente'}</small></span></li>)}</ol>}
    {s.stage==='DELIVERED'&&<B3DeliveredSurvey key={s.createKey} order={s}/>}
    {compact&&!live&&<p className="b3-tracking-caption">Último estado guardado</p>}
    {compact&&trackable&&onResume&&<div className="b3-tracking-actions"><button type="button" disabled={busy} onClick={()=>onResume(s.createKey,false)}>{['APPROVED','PAYMENT_PENDING'].includes(s.stage)?'Continuar al pago':'Ver detalles del pedido'} <ArrowRight size={16}/></button>{s.kind==='immediate'&&!!s.interactionId&&['APPROVED','PAYMENT_PENDING','PAYMENT_UNCERTAIN','AWAITING_VERIFICATION','CONFIRMED'].includes(s.stage)&&<button type="button" disabled={busy} onClick={()=>onResume(s.createKey,true)}><MessageCircle size={16}/> Chatear con el local</button>}</div>}
    {!compact&&s.stage==='DELIVERED'&&<SiteLink className="commercial-button commercial-button--red b3-reorder-button"
      to="/carta" onClick={()=>{
        try{sessionStorage.setItem('b3-web-reorder-intent-v1',JSON.stringify({
          orderKey:s.createKey,items:s.items.map(item=>({productId:item.productId,quantity:item.quantity,name:item.name}))
        }));}catch{}
      }}>Volver a elegir estos platos <ArrowRight size={16}/></SiteLink>}
    {!compact&&s.items.some(x=>x.imageUrl)&&<div className="b3-web-order-thumbnails" aria-label="Productos del pedido">
      {s.items.filter(x=>x.imageUrl).slice(0,5).map(x=><img key={x.productId}
        src={x.imageUrl} alt={x.name} title={x.name} loading="lazy"/>)}
    </div>}
   </div>
   <strong>{soles(s.subtotal+s.deliveryFeePen)}</strong>
  </article>;})}
  <p className={compact?"b3-tracking-caption":"commercial-micro"}>{compact?"El historial se conserva en esta sesión. Los pedidos activos se actualizan mientras navegas por la carta.":"El historial se conserva únicamente durante esta sesión del navegador; para recuperarlo en otro dispositivo hace falta una autenticación web autorizada por el backend."}</p>
 </div>;
}
