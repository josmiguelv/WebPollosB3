import { useState } from 'react';
import { ArrowRight, RefreshCw, ShieldCheck, ShoppingBag } from 'lucide-react';
import { soles } from '@/lib/storefront/catalog';
import { SiteLink } from '@/lib/navigation';
import { readWebSession, readWebOrderHistory, pollImmediateWebOrder, closeDeliveredWebOrder,
  type B3WebSession } from '@/lib/storefront/web-commerce-client';
import { pollWebReservation } from '@/lib/storefront/web-reservations-client';
import { publicOrderCode } from '@/lib/storefront/scheduled-order-forms';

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
export function WebOrdersLive(){
 const [current,setCurrent]=useState<B3WebSession|null>(()=>readWebSession());
 const [history,setHistory]=useState<B3WebSession[]>(()=>readWebOrderHistory());
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const refresh=async()=>{
  if(busy)return;
  setBusy(true);setError('');
  try{
   const latest=readWebSession();
   if(latest){
    const result=latest.kind==='reservation'?
     await pollWebReservation(latest):await pollImmediateWebOrder(latest);
    // Delivery requires an explicit agent message plus backend close confirmation.
    // A payment confirmation by itself is never proof of delivery.
    if(result.kind==='immediate'&&result.stage==='CONFIRMED'&&
       !result.communicationClosed&&result.messages?.some(m=>
         ['entregado','pedido entregado'].includes(m.text.toLocaleLowerCase('es-PE')
           .normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim()
           .replace(/[.!]+$/,'').trim()))){
      try{await closeDeliveredWebOrder(result);}catch{}
    }
    setCurrent({...result});
   }else setCurrent(null);
   setHistory(readWebOrderHistory());
  }catch(e){setError(e instanceof Error?e.message:'No se pudo actualizar el pedido.');}
  finally{setBusy(false);}
 };
 const all=[
  ...(current?[current]:[]),
  ...history.filter(h=>h.createKey!==current?.createKey),
 ].slice(0,15);
 return <div className="commercial-checkout-card">
  <span className="commercial-kicker">PEDIDOS DE ESTA SESIÓN</span>
  <p>Mostramos únicamente los pedidos que este navegador puede consultar de forma autorizada. No inventamos estados ni historial.</p>
  <button type="button" className="commercial-button commercial-button--red" onClick={()=>void refresh()} disabled={busy}>
   <RefreshCw size={17}/>{busy?'Consultando…':'Actualizar estado'}
  </button>
  {error&&<p role="alert">{error}</p>}
  {!all.length&&<div className="commercial-cart-empty"><ShoppingBag size={34}/>
   <h3>Aún no hay pedidos en esta sesión.</h3>
   <SiteLink to="/carta" className="commercial-button commercial-button--red">EXPLORAR LA CARTA <ArrowRight size={16}/></SiteLink>
  </div>}
  {all.map(s=><article className="commercial-order-line" key={s.createKey}>
   <div className="commercial-order-monogram">{s.items.find(x=>x.imageUrl)?.imageUrl?
     <img src={s.items.find(x=>x.imageUrl)!.imageUrl} alt="" loading="lazy"
       style={{width:'100%',height:'100%',objectFit:'cover',borderRadius:10}}/>:
     <ShieldCheck size={20}/>}</div>
   <div><h3>{s.date||s.kind==='reservation'?'Reserva programada':'Pedido inmediato'}</h3>
    <p>{displayCode(s)}</p>
    <p><strong>{s.kind==='reservation'&&s.stage==='CONFIRMED'?'Reserva registrada · pago sin confirmación verificada':stateText[s.stage]||'Estado pendiente de consulta'}</strong></p>
    {s.kind==='reservation'&&s.stage==='CONFIRMED'&&<p>Segundo formulario no verificado. Consulta con el agente.</p>}
    {s.kind==='immediate'&&s.stage==='CONFIRMED'&&s.paymentMethod==='cash'&&<p>Efectivo pendiente de cobro al recibir.</p>}
    {s.date&&s.time&&<p>{s.date} · {s.time}</p>}
    <small>{s.items.map(x=>x.quantity+' × '+x.name).join(' · ')}</small>
    {s.stage==='DELIVERED'&&<SiteLink className="commercial-button commercial-button--red b3-reorder-button"
      to="/carta" onClick={()=>{
        try{sessionStorage.setItem('b3-web-reorder-intent-v1',JSON.stringify({
          orderKey:s.createKey,items:s.items.map(item=>({productId:item.productId,quantity:item.quantity,name:item.name}))
        }));}catch{}
      }}>Volver a elegir estos platos <ArrowRight size={16}/></SiteLink>}
    {s.items.some(x=>x.imageUrl)&&<div className="b3-web-order-thumbnails" aria-label="Productos del pedido">
      {s.items.filter(x=>x.imageUrl).slice(0,5).map(x=><img key={x.productId}
        src={x.imageUrl} alt={x.name} title={x.name} loading="lazy"/>)}
    </div>}
   </div>
   <strong>{soles(s.subtotal+s.deliveryFeePen)}</strong>
  </article>)}
  <p className="commercial-micro">El historial se conserva únicamente durante esta sesión del navegador; para recuperarlo en otro dispositivo hace falta una autenticación web autorizada por el backend.</p>
 </div>;
}
