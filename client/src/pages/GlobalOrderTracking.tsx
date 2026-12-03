import {useEffect,useState} from 'react';
import {listWebOrders,isTrackableWebOrder,WEB_ORDERS_CHANGED,pollImmediateWebOrder,closeDeliveredWebOrder,readWebPaymentWindow,deliveryProgress,type B3WebSession} from '@/lib/storefront/web-commerce-client';
import {pollWebReservation} from '@/lib/storefront/web-reservations-client';
import {B3DeliveredSurvey} from './B3DeliveredSurvey';
export const checkoutPollingKeys=new Set<string>();
export const historyPollingKeys=new Set<string>();
export function notifyPollingOwnership(){window.dispatchEvent(new Event('b3-polling-ownership-changed'));}
export function GlobalOrderTracking(){
 const [notice,setNotice]=useState('');
 const [delivered,setDelivered]=useState<B3WebSession|null>(null);
 useEffect(()=>{
 let stopped=false,busy=false,timer:number|undefined,hide:number|undefined;
 const previous=new Map(listWebOrders().map(s=>[s.createKey,s.stage+':'+deliveryProgress(s)]));
 const sync=()=>{
  const orders=listWebOrders();
  const keys=new Set(orders.map(s=>s.createKey));
  for(const key of previous.keys())if(!keys.has(key))previous.delete(key);
  for(const s of orders){
   const next=s.stage+':'+deliveryProgress(s),old=previous.get(s.createKey);
   previous.set(s.createKey,next);
   if(old&&old!==next){
    const p=deliveryProgress(s);
    const label=s.stage==='DELIVERED'?'¡Pedido entregado!':p>=2.5?(s.mode==='pickup'?'Tu pedido está listo para recoger':'¡Tu pedido está en camino!'):p>=2?'Estamos preparando tu pedido':s.stage==='CONFIRMED'?'Pedido confirmado':s.stage==='APPROVED'?'Pedido aceptado':s.stage==='REJECTED'?'Pedido rechazado':s.stage==='EXPIRED'?'Pedido vencido':s.stage==='CANCELLED'?'Pedido cancelado':'';
    if(label){setNotice(label);window.clearTimeout(hide);hide=window.setTimeout(()=>setNotice(''),6000);}
    if(s.stage==='DELIVERED'&&!checkoutPollingKeys.has(s.createKey))setDelivered(s);
   }
  }
  if(!busy){window.clearTimeout(timer);timer=undefined;if(document.visibilityState==='visible'&&orders.some(s=>isTrackableWebOrder(s)&&!!(s.interactionId||s.reservationId)&&!checkoutPollingKeys.has(s.createKey)&&!historyPollingKeys.has(s.createKey)))timer=window.setTimeout(()=>void poll(),15000);}
 };
 const poll=async()=>{
  if(stopped||busy||document.visibilityState!=='visible')return;
  busy=true;
  try{for(const s of listWebOrders().filter(isTrackableWebOrder)){
   if(stopped||document.visibilityState!=='visible')break;
   if(checkoutPollingKeys.has(s.createKey)||historyPollingKeys.has(s.createKey)||!(s.interactionId||s.reservationId))continue;
   historyPollingKeys.add(s.createKey);
   try{const r=s.kind==='reservation'?await pollWebReservation(s):await pollImmediateWebOrder(s);
   if(stopped||checkoutPollingKeys.has(s.createKey))continue;
   if(r.kind==='immediate'&&r.stage==='CONFIRMED'&&!r.communicationClosed&&r.messages?.some(m=>['entregado','pedido entregado'].includes(m.text.toLocaleLowerCase('es-PE').trim().replace(/[.!]+$/,'').trim())))await closeDeliveredWebOrder(r);
   if(r.kind==='immediate'&&r.stage==='PAYMENT_PENDING')await readWebPaymentWindow(r);
   }catch{}finally{historyPollingKeys.delete(s.createKey);}
  }}finally{busy=false;if(!stopped)sync();}
 };
 const wake=()=>{sync();if(document.visibilityState==='visible')void poll();};
 window.addEventListener('b3-polling-ownership-changed',sync);window.addEventListener(WEB_ORDERS_CHANGED,sync);window.addEventListener('focus',wake);document.addEventListener('visibilitychange',wake);wake();
 return()=>{stopped=true;window.clearTimeout(timer);window.clearTimeout(hide);window.removeEventListener('b3-polling-ownership-changed',sync);window.removeEventListener(WEB_ORDERS_CHANGED,sync);window.removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake);};
 },[]);
 return <>{notice&&<div role="status" style={{position:'fixed',top:16,left:'50%',transform:'translateX(-50%)',width:'min(90%,480px)',zIndex:9998,background:'#202020',color:'#fff',border:'1px solid #ff4938',borderRadius:12,padding:16,textAlign:'center'}}>{notice}</div>}{delivered&&<div style={{position:'fixed',width:1,height:1,overflow:'hidden'}}><B3DeliveredSurvey key={delivered.createKey} order={delivered}/></div>}</>;
}
