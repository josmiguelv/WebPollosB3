import {useEffect,useRef,useState} from 'react';
import {ClipboardList,X} from 'lucide-react';
import type {ComponentProps} from 'react';
import {CartaCompra} from './CartaCompra';
import {WebOrdersLive,isTrackableOrder} from './WebOrdersLive';
import {readWebOrder} from '@/lib/storefront/web-commerce-client';
import './orders-tracking-popup.css';

type Props=Omit<ComponentProps<typeof CartaCompra>,'onClose'|'onTracking'|'trackingOverlay'|'initialChat'|'orderKey'>&{
 onClose:()=>void;onCountChange:(count:number)=>void;
};
export function OrdersTrackingPopup({onClose,onCountChange,...checkout}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const [view,setView]=useState<'list'|'order'|'chat'>('list');
 const [selected,setSelected]=useState('');
 const [busy,setBusy]=useState(false);
 const busyRef=useRef(false);
 const onBusyChange=(value:boolean)=>{busyRef.current=value;setBusy(value);};
 useEffect(()=>{
  const element=dialog.current,previous=document.body.style.overflow;
  const focus=document.activeElement instanceof HTMLElement?document.activeElement:null;
  document.body.style.overflow='hidden';
  element?.showModal();
  return ()=>{
   if(element?.open)element.close();
   document.body.style.overflow=previous;
   focus?.focus({preventScroll:true});
  };
 },[]);
 const close=()=>{if(!busyRef.current&&view==='list')onClose();};
 const resume=(key:string,chat:boolean)=>{
  if(busyRef.current||!isTrackableOrder(readWebOrder(key)))return;
  setSelected(key);setView(chat?'chat':'order');
 };
 return <dialog ref={dialog} className={'b3-orders-tracking-dialog'+(view!=='list'?' is-order':'')}
  aria-label="Mis pedidos" onCancel={e=>{e.preventDefault();close();}}>
  {view==='list'?<>
   <header className="b3-tracking-head"><div><small>POLLOS B3</small><h2><ClipboardList size={22}/> Mis pedidos</h2></div>
    <button type="button" aria-label="Cerrar seguimiento" disabled={busy} onClick={close}><X size={23}/></button></header>
   <div className="b3-tracking-body"><WebOrdersLive compact onResume={resume} onCountChange={onCountChange}
    onBusyChange={onBusyChange} storeName={id=>checkout.data?.stores.find(s=>s.id===id)?.name||'Local seleccionado'}/></div>
  </>:<CartaCompra key={selected} {...checkout} orderKey={selected} trackingOverlay initialChat={view==='chat'} onTracking={()=>setView('list')} onClose={()=>setView('list')}/>}
 </dialog>;
}
