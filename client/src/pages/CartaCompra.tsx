import {cacheChatImage,readChatImages} from './chat-image-cache';
import {checkoutPollingKeys,notifyPollingOwnership} from './GlobalOrderTracking';
import { useDeliverySearch } from '@/lib/storefront/delivery-search';
import { deliveryPlusCode } from '@/lib/storefront/delivery-plus-code';
import { reverseDeliveryAddress } from '@/lib/storefront/delivery-geocoding';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, CreditCard, MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Store, Truck, UploadCloud, X, Navigation, ExternalLink, LocateFixed, MapPin, Camera, Image, ArrowUp } from 'lucide-react';
import { soles } from '@/lib/storefront/catalog';
import { validateWebCheckout, confirmImmediateAgentBeforeCreate, checkStoreAgent, type CheckoutQuote } from '@/lib/storefront/web-checkout-validation';
import { isWebOrderingEnabled } from '@/lib/storefront/web-qa-config';
import { loadMobileConfig } from '@/lib/storefront/mobile-config';
import { storeReceptionPhase, storeCanReceive, storeModeEnabled, reservationTime, canReserveAt } from '@/lib/storefront/store-reception';
import type { B3Store } from '@/lib/storefront/catalog';
import {
  readCheckoutSession, readWebOrder, clearFinishedWebSession, prepareImmediateWebOrder, submitImmediateWebOrder,
  pollImmediateWebOrder, beginImmediatePayment, uploadWebReceipt, sendImmediatePayment,
  readWebPaymentWindow, cancelWebOrder, sendWebOrderMessage, sendWebOrderImage, closeDeliveredWebOrder,
  retryUncertainPaymentForm,
  type B3WebSession, type B3Method,
} from '@/lib/storefront/web-commerce-client';
import {
  quoteWebReservation, prepareWebReservation, submitWebReservation,
  pollWebReservation, type ReservationQuote,
} from '@/lib/storefront/web-reservations-client';
import type { B3Catalog } from '@/lib/storefront/catalog';
import type { CartItem, Delivery } from './Home';
import { B3DeliveredSurvey } from './B3DeliveredSurvey';
import { deliveryProgress } from '@/lib/storefront/web-commerce-client';
import { B3StateIllustration } from './B3StateIllustration';
import { PaymentArtwork } from './PaymentArtwork';
import { cashBreakdown } from '@/lib/storefront/payment-ui';
import './carta-compra.css';


function ConfirmedPreparation({order,store}:{order:{mode:string;date?:string;time?:string};store?:B3Store}){
 const scheduled=Boolean(order.date&&order.time);
 const at=scheduled?Date.parse(order.date+'T'+order.time+':00-05:00'):NaN;
 const fmt=(ms:number)=>new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',hour:'numeric',minute:'2-digit',hour12:true}).format(ms);
 const minutes=scheduled?store?.reservationPreparationMinutes:order.mode==='pickup'?store?.pickupPreparationMinutes:store?.deliveryPreparationMinutes;
 return <div style={{display:'grid',gap:8,padding:16,borderRadius:14,background:'#242424',width:'100%',boxSizing:'border-box',textAlign:'center'}}>
 {scheduled&&Number.isFinite(at)?<><span>{order.mode==='pickup'?'Horario programado de recojo':'Horario programado de entrega'}</span><strong>{new Intl.DateTimeFormat('es-PE',{timeZone:'America/Lima',weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(at)}</strong><strong style={{fontSize:22,color:'#ff4949'}}>{fmt(at-900000)} – {fmt(at+900000)}</strong><small>15 minutos antes o después de la hora seleccionada.</small>{order.mode==='pickup'&&minutes&&<small>Preparación configurada: {minutes} minutos.</small>}</>:scheduled?<small>Consulta el horario programado con la sede.</small>:<><span>Tiempo estimado de preparación</span>{minutes?<strong style={{fontSize:26,color:'#ff4949'}}>{minutes} minutos</strong>:<small>Pendiente de confirmación por la sede.</small>}{order.mode==='delivery'?<small>Antes de salir de tienda. No incluye el tiempo de traslado a tu domicilio.</small>:<small>Tiempo de preparación en tienda. Consulta el avance en Mis pedidos.</small>}</>}
 </div>;
}
export function PickupDirections({store}:{store?:B3Store}){
  if(!store)return null;
  const {latitude,longitude,address}=store;
  const valid=typeof latitude==='number'&&typeof longitude==='number'&&Number.isFinite(latitude)&&Number.isFinite(longitude)&&Math.abs(latitude)<=90&&Math.abs(longitude)<=180&&(latitude!==0||longitude!==0);
  const destination=valid?latitude+','+longitude:address?.trim();
  if(!destination)return null;
  return <div style={{display:'grid',gap:8,width:'100%',marginTop:8}}>
    {address&&<small style={{color:'#aaa'}}>{address}</small>}
    <a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(destination)} target="_blank" rel="noopener noreferrer" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,minHeight:44,padding:'10px 14px',border:'1px solid #ff3020',borderRadius:12,color:'#ff4938',textDecoration:'none',fontWeight:600}}><Navigation size={18}/> Cómo llegar <ExternalLink size={14}/></a>
  </div>;
}

type Step = 'cart' | 'delivery' | 'contact' | 'payment';
const steps: Step[] = ['cart','delivery','contact','payment'];
const labels:Record<Step,string> = {
  cart:'Mi pedido', delivery:'Entrega o recojo', contact:'Tus datos', payment:'Resumen y pago',
};
const methodLabel:Record<B3Method,string>={yape:'Yape',plin:'Plin',cash:'Efectivo',card:'Tarjeta'};
type Props={cart:CartItem[];total:number;data:B3Catalog|null;delivery:Delivery;demo:boolean;
  setQty:(key:string,qty:number)=>void;setDelivery:(delivery:Delivery)=>void;onClose:()=>void;onTracking?:()=>void;trackingOverlay?:boolean;initialChat?:boolean;orderKey?:string};
export function CartaCompra({cart,total,data,delivery,demo,setQty,setDelivery,onClose,onTracking,trackingOverlay=false,initialChat=false,orderKey}:Props){
  const [step,setStep]=useState<Step>(()=>(orderKey?readWebOrder(orderKey):readCheckoutSession())?'payment':'cart');
  const [mode,setMode]=useState<'delivery'|'pickup'>(delivery.mode);
  const [schedule,setSchedule]=useState<'now'|'later'>('now');
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [address,setAddress]=useState(delivery.address);
  const [district,setDistrict]=useState('');
  const [reference,setReference]=useState('');
  const [storeId,setStoreId]=useState(delivery.storeId);
  const [coords,setCoords]=useState<{latitude:number;longitude:number}|null>(null);
  const [person,setPerson]=useState({name:'',phone:'',email:'',note:''});
  const [quote,setQuote]=useState<CheckoutQuote|null>(null);
  const [reservationQuote,setReservationQuote]=useState<ReservationQuote|null>(null);
  const [validatedKey,setValidatedKey]=useState('');
  const [session,setSession]=useState<B3WebSession|null>(()=>orderKey?readWebOrder(orderKey):readCheckoutSession());
  const [method,setMethod]=useState<B3Method|null>(null);
  const [paymentPanel,setPaymentPanel]=useState<'methods'|'details'>('methods');
  const [chatOpen,setChatOpen]=useState(initialChat);
  const [unread,setUnread]=useState(0);
  const seenChat=useRef<{key:string;ids:Set<string>}>({key:'',ids:new Set()});
  const audioRef=useRef<AudioContext|null>(null);
  useEffect(()=>{
    const unlock=()=>{try{const ctx=audioRef.current??new AudioContext();audioRef.current=ctx;void ctx.resume().catch(()=>{});}catch{}};
    window.addEventListener('pointerdown',unlock,{once:true});
    return()=>{window.removeEventListener('pointerdown',unlock);void audioRef.current?.close().catch(()=>{});audioRef.current=null;};
  },[]);
  useEffect(()=>{
    const key=session?.createKey||'';
    const ids=(session?.messages||[]).map(m=>m.id);
    const seen=seenChat.current;
    if(seen.key!==key){seenChat.current={key,ids:new Set(ids)};setUnread(0);return;}
    const fresh=ids.filter(id=>!seen.ids.has(id));
    fresh.forEach(id=>seen.ids.add(id));
    if(chatOpen){setUnread(0);return;}
    if(!fresh.length||!key||session?.communicationClosed)return;
    setUnread(n=>n+fresh.length);
    if(document.visibilityState!=='visible')return;
    try{navigator.vibrate?.(120);}catch{}
    try{const ctx=audioRef.current;if(ctx?.state==='running'){const osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=740;gain.gain.setValueAtTime(.045,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.18);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+.18);}}catch{}
  },[session?.createKey,session?.messages,session?.communicationClosed,chatOpen]);
  const [cashAmount,setCashAmount]=useState('');
  const [cashExact,setCashExact]=useState(true);
  const [receipt,setReceipt]=useState<File|null>(null);
  const [receiptPreview,setReceiptPreview]=useState<string|null>(null);
  const [message,setMessage]=useState('');
  const [chatImage,setChatImage]=useState<{file:File;key:string;preview:string;orderKey:string}|null>(null);
  const [chatImageError,setChatImageError]=useState('');
  const [localChatImages,setLocalChatImages]=useState<Record<string,string>>({});
  const chatListRef=useRef<HTMLDivElement>(null);
  const chatAtBottom=useRef(true);
  const localImageRevision=useRef(0);
  const [imageRevision,setImageRevision]=useState(0);
  const outgoingImageKeys=(session?.outgoing||[]).filter(m=>m.text==='Imagen adjunta').map(m=>m.id).join(',');
  useEffect(()=>{
    let active=true;const urls:Record<string,string>={};setLocalChatImages({});
    const orderKey=session?.createKey;
    if(chatOpen&&orderKey){
      const ids=outgoingImageKeys.split(',').filter(Boolean);
      void readChatImages(ids.map(id=>orderKey+':'+id)).then(images=>{
        if(!active)return;
        for(const id of new Set(ids)){const blob=images.get(orderKey+':'+id);if(blob)urls[id]=URL.createObjectURL(blob);}
        setLocalChatImages({...urls});
      }).catch(()=>{/* cache unavailable */});
    }
    return ()=>{active=false;Object.values(urls).forEach(url=>URL.revokeObjectURL(url));};
  },[chatOpen,session?.createKey,outgoingImageKeys,imageRevision]);
  const scrollChatBottom=()=>{const el=chatListRef.current;if(el)el.scrollTop=el.scrollHeight;};
  useEffect(()=>{if(chatOpen){chatAtBottom.current=true;const frame=requestAnimationFrame(scrollChatBottom);return ()=>cancelAnimationFrame(frame);}},[chatOpen,session?.createKey]);
  useEffect(()=>{if(chatOpen&&chatAtBottom.current){const frame=requestAnimationFrame(scrollChatBottom);return ()=>cancelAnimationFrame(frame);}},[chatOpen,session?.messages,session?.outgoing,localChatImages]);
  const [attachmentMenu,setAttachmentMenu]=useState(false);
  useEffect(()=>{if(!chatOpen)setAttachmentMenu(false);},[chatOpen]);
  useEffect(()=>()=>{if(chatImage)URL.revokeObjectURL(chatImage.preview);},[chatImage]);
  useEffect(()=>{setChatImage(null);setChatImageError('');},[session?.createKey]);
  const [clock,setClock]=useState(Date.now());
  const [locating,setLocating]=useState(false);
  const [gpsPoint,setGpsPoint]=useState<{latitude:number;longitude:number;accuracy:number|null}|null>(null);
  const [gpsError,setGpsError]=useState('');
  const [resolvedFields,setResolvedFields]=useState({address:false,district:false});
  const addressLocked=locating||!!gpsPoint&&resolvedFields.address;
  const districtLocked=locating||!!gpsPoint&&resolvedFields.district;
  const [deliveryError,setDeliveryError]=useState('');
  const deliveryErrorRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{if(deliveryError)deliveryErrorRef.current?.scrollIntoView({block:'nearest',behavior:'smooth'});},[deliveryError]);
  const [deliveryAttempted,setDeliveryAttempted]=useState(false);
  const locationGeneration=useRef(0);
  const [storeCheck,setStoreCheck]=useState<{loading:boolean;stores:B3Store[];agents:Record<string,boolean>;message:string}>({loading:true,stores:[],agents:{},message:''});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [submitPhase,setSubmitPhase]=useState('');
  const inFlight=useRef(false);
  const mainRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(!receipt){setReceiptPreview(null);return;}
    const url=URL.createObjectURL(receipt);
    setReceiptPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[receipt]);
  const reduced=useReducedMotion();
  const enabled=isWebOrderingEnabled();
  const index=steps.indexOf(step);
  const count=cart.reduce((sum,item)=>sum+item.qty,0);
  const demoInCart=cart.some(item=>item.productId.startsWith('demo-'));
  useEffect(()=>{
    if(step!=='delivery')return;
    let active=true,checking=false,initial=true;
    const controller=new AbortController();
    const refresh=async()=>{
      if(checking)return;checking=true;
      if(initial)setStoreCheck(old=>({...old,loading:true,message:''}));
      try{
        const live=await loadMobileConfig(controller.signal);
        if(live.revision!==data?.revision)throw Error('La carta cambió. Recarga la página para revisar tu pedido.');
        // Query agents for published service stores first, regardless of reception hours.
        // Both modalities use the same store-level agent result; commercial restrictions follow.
        const candidates=live.stores.filter(s=>storeModeEnabled(s,'delivery')||storeModeEnabled(s,'pickup'));
        const entries=await Promise.all(candidates.map(async s=>{
          return [s.id,await checkStoreAgent(s.id,controller.signal,true)] as const;
        }));
        if(active)setStoreCheck({loading:false,stores:live.stores,agents:Object.fromEntries(entries),message:''});
      }catch(e){if(active)setStoreCheck(old=>({...old,loading:false,agents:{},message:e instanceof Error&&e.message.startsWith('La carta cambió')?e.message:'No pudimos consultar la disponibilidad. Intenta nuevamente.'}));}
      finally{checking=false;initial=false;}
    };
    void refresh();
    const timer=window.setInterval(()=>void refresh(),30000);
    return ()=>{active=false;controller.abort();window.clearInterval(timer);};
  },[step,mode,schedule,data?.revision]);
  const eligibleFor=(s:B3Store,choice:'delivery'|'pickup')=>storeCheck.agents[s.id]===true&&storeModeEnabled(s,choice)&&storeCanReceive(s)&&
    (choice!=='delivery'||s.consultOrderAvailability===true)&&
    (schedule!=='later'||s.reservationEnabled===true&&(!date||!time||canReserveAt(s,date,time)));
  const eligible=(s:B3Store)=>eligibleFor(s,mode);
  const agentAvailable=!storeCheck.message&&storeCheck.stores.some(s=>storeModeEnabled(s,mode)&&storeCheck.agents[s.id]===true);
  const availablePickup=!storeCheck.loading&&!storeCheck.message&&storeCheck.stores.some(s=>eligibleFor(s,'pickup'));
  const serviceNotice=storeCheck.loading?'Consultando atención…':storeCheck.message?'No pudimos consultar la atención.':!agentAvailable?'Por ahora no podemos atender pedidos.':'Modalidad u horario no disponible.';
  const attentionReady=!storeCheck.loading&&!storeCheck.message&&agentAvailable;
  const stores=storeCheck.stores.filter(s=>storeModeEnabled(s,'pickup'));
  const store=stores.find(s=>s.id===storeId&&eligible(s));
  const availableDelivery=!storeCheck.message&&storeCheck.stores.some(eligible);
  const [deliveryEditorOpened,setDeliveryEditorOpened]=useState(false);
  useEffect(()=>{if(step==='delivery'&&mode==='delivery'&&attentionReady&&availableDelivery)setDeliveryEditorOpened(true);},[step,mode,attentionReady,availableDelivery]);
  const showDeliveryEditor=deliveryEditorOpened||attentionReady&&availableDelivery;
  const validSchedule=schedule==='now'||(Number.isFinite(reservationTime(date,time))&&reservationTime(date,time)>Date.now());
  const storeStatus=(s:B3Store)=>storeCheck.loading?'Consultando atención…':!storeCheck.agents[s.id]?'No disponible':
    !storeCanReceive(s)?'Cerrado':schedule==='later'&&s.reservationEnabled!==true?'Sin pedidos programados':
    schedule==='later'&&date&&time&&!canReserveAt(s,date,time)?'Horario no disponible':
    storeReceptionPhase(s)==='EARLY'?'Atención anticipada':'Disponible';
  const fingerprint=JSON.stringify({
    cart:cart.map(x=>[x.key,x.productId,x.qty,x.unit,x.extras]),
    revision:data?.revision,mode,address,district,reference,coords,storeId,schedule,date,time,
  });
  const latestFingerprint=useRef(fingerprint);
  latestFingerprint.current=fingerprint;
  const currentQuote=fingerprint===validatedKey?quote:null;
  const currentReservationQuote=fingerprint===validatedKey?reservationQuote:null;
  const activeQuote=schedule==='later'?currentReservationQuote:currentQuote;
  const methods=session?.paymentMethods??(
    activeQuote?.paymentMethods.map(m=>String(m).toLowerCase()==='efectivo'?'cash' as const:
      String(m).toLowerCase() as B3Method).filter(m=>Object.hasOwn(methodLabel,m))??[]);
  const paymentArtworkFor=(choice:B3Method):string|null=>data?(
    data.stores.find(x=>x.id===(session?.storeId??activeQuote?.storeId))?.paymentOptions?.[
      session?.kind==='reservation'?'reservation':session?.mode??mode
    ]?.find(x=>x.method===choice)?.imageUrl||data.paymentImages?.[choice]||null
  ):null;
  const paymentImage=method?paymentArtworkFor(method):null;
  const paymentTotal=session?session.subtotal+session.deliveryFeePen:total;
  const cash=cashBreakdown(paymentTotal,cashExact,cashAmount);
  const reservationPaymentBlocked=session?.kind==='reservation';
  const validReceipt=!!receipt&&['image/jpeg','image/png','image/webp'].includes(receipt.type)&&receipt.size>0&&receipt.size<=4*1024*1024;
  const validDestination=!storeCheck.loading&&!storeCheck.message&&validSchedule&&(mode==='pickup'?!!store:
    availableDelivery&&address.trim().length>=6&&district.trim().length>=2&&!!coords&&!!activeQuote);
  const contactParts=person.name.trim().replace(/\s+/g,' ').split(' ');
  const [contactAttempted,setContactAttempted]=useState(false);
  const nameError=!person.name.trim()?'Ingresa tu nombre y apellido.':
    contactParts[0].length<2?'Ingresa un nombre válido.':
    contactParts.length<2||contactParts.slice(1).join(' ').length<2?'Ingresa tu apellido para continuar.':
    contactParts[0].length>60||contactParts.slice(1).join(' ').length>60?'Nombre y apellido deben tener hasta 60 caracteres cada uno.':'';
  const phoneError=!person.phone.trim()?'Ingresa tu número de celular.':
    !/^\d{9}$/.test(person.phone.trim())?'Tu celular debe tener 9 dígitos.':
    !/^9/.test(person.phone.trim())?'Tu celular debe comenzar con 9.':'';
  const emailError=person.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email.trim())?'Ingresa un correo electrónico válido.':'';
  const validContact=!nameError&&!phoneError&&!emailError;
  const valid=step==='cart'?count>0:step==='delivery'?validDestination:step==='contact'?validContact:false;
  const validationIssues:string[]=[];
  if(!data?.revision)validationIssues.push('No pudimos cargar la carta.');
  if(!cart.length)validationIssues.push('Agrega un producto al carrito.');
  if(demoInCart)validationIssues.push('Retira los productos de demostración del carrito.');
  if(mode==='pickup'&&!store)validationIssues.push('Selecciona un local disponible.');
  if(mode==='delivery'&&!availableDelivery)validationIssues.push('Delivery no disponible por el momento.');
  if(mode==='delivery'){
    if(address.trim().length<6)validationIssues.push('Completa la dirección de entrega.');
    if(district.trim().length<2)validationIssues.push('Completa el distrito.');
    if(!coords)validationIssues.push('Confirma tu dirección.');
  }
  if(schedule==='later'&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
    validationIssues.push('Selecciona la fecha y hora del pedido programado.');
  if(nameError)validationIssues.push(nameError);
  if(phoneError)validationIssues.push(phoneError);
  if(emailError)validationIssues.push(emailError);
  const readyToValidate=validationIssues.length===0;
  const pending=session&&!['CONFIRMED','DELIVERED','CANCELLED','EXPIRED','REJECTED'].includes(session.stage);
  const approvalDeadline=session?.approvalDeadlineAt&&Number.isFinite(Date.parse(session.approvalDeadlineAt))
    ?Date.parse(session.approvalDeadlineAt)
    :data?.orderAcceptance?.enabled!==false&&data?.orderAcceptance?.minutes&&session
      ?session.createdAt+data.orderAcceptance.minutes*60_000:null;
  const approvalRemaining=session?.stage==='WAITING_APPROVAL'&&approvalDeadline!==null
    ?Math.max(0,Math.ceil((approvalDeadline-clock)/1000)):null;
  const paymentRemaining=session?.paymentExpiresAt&&Number.isFinite(Date.parse(session.paymentExpiresAt))
    ?Math.max(0,Math.ceil((Date.parse(session.paymentExpiresAt)-clock)/1000)):null;
  const accepted=['APPROVED','PAYMENT_PENDING','PAYMENT_UNCERTAIN','AWAITING_VERIFICATION','CONFIRMED'].includes(session?.stage??'');
  const canChat=session?.kind==='immediate'&&accepted&&!!session.interactionId&&!session.communicationClosed;
  const paymentScreen=!session?'review':
    ['PREPARED','CREATING','FORM_UNCERTAIN','WAITING_APPROVAL'].includes(session.stage)?'approval':
    session.stage==='APPROVED'?(session.kind==='reservation'?'payment':'opening'):
    session.stage==='PAYMENT_PENDING'?'payment':
    ['PAYMENT_UNCERTAIN','AWAITING_VERIFICATION'].includes(session.stage)?'verification':
    session.stage==='CONFIRMED'?(session.kind==='reservation'?'reservationRegistered':'success'):session.stage==='DELIVERED'?'delivered':'stopped';
  // La ilustración indica falta de confirmación, no falta de stock.
  // Solo corresponde al rechazo previo a la aprobación o al segundo FORM.
  const productsUnconfirmed=session?.stage==='REJECTED'&&
    !session.approvalMessageId&&!session.paymentFormSent&&!session.paymentMethod;
  const deliveryUnavailable=mode==='delivery'&&
    /delivery no disponible|reparto no disponible|fuera de cobertura|no podemos atender (?:tu )?delivery/i.test(error);
  const paymentTitle:Record<string,string>={
    review:'Revisar pedido',approval:'Confirmación del local',opening:'Pedido aceptado',
    payment:'Elegir y pagar',verification:'Validando el pago',success:session?.date?'Reserva confirmada':session?.paymentMethod==='cash'?'Pedido confirmado':'Pago confirmado',delivered:'Pedido entregado',
    reservationRegistered:'Reserva registrada',stopped:'Estado del pedido',
  };
  const storeName=session?
    (data?.stores.find(x=>x.id===session.storeId)?.name||'Local seleccionado'):
    activeQuote?.storeName||store?.name||'Por confirmar';
  const stableStatus:Record<string,string>={
    PREPARED:'Solicitud preparada',CREATING:'Registrando solicitud',
    FORM_UNCERTAIN:'Verificando tu solicitud',
    WAITING_APPROVAL:'Esperando confirmación del local',
    APPROVED:'Pedido aceptado',
    PAYMENT_PENDING:'Selecciona el medio de pago',
    PAYMENT_UNCERTAIN:'Verificando el envío',
    AWAITING_VERIFICATION:'Esperando validación del pago',
    CONFIRMED:'Pedido confirmado',DELIVERED:'Pedido entregado',REJECTED:'Solicitud rechazada',
    EXPIRED:'Solicitud vencida',CANCELLED:'Solicitud cancelada',
  };
  const displaySession=(value:B3WebSession)=>{setSession({...value});setClock(Date.now());};
  useEffect(()=>{if(session){setStep('payment');setMethod(session.paymentMethod||null);}},[]);
  useEffect(()=>{
    if(!session||['CANCELLED','REJECTED','EXPIRED'].includes(session.stage))return;
    const timer=window.setInterval(()=>setClock(Date.now()),1000);
    return ()=>window.clearInterval(timer);
  },[session?.stage]);
  useEffect(()=>{
    if(!session||!enabled||!session.interactionId&&!session.reservationId&&session.kind==='immediate')return;
    if(['REJECTED','EXPIRED','CANCELLED','DELIVERED'].includes(session.stage))return;
    const pollingKey=session.createKey;
    checkoutPollingKeys.add(pollingKey);notifyPollingOwnership();
    let active=true,checking=false;
    const check=async()=>{
      if(checking||inFlight.current)return;checking=true;
      try{
        const latest=readWebOrder(session.createKey);
        if(!latest||latest.createKey!==session.createKey)return;
        const result=latest.kind==='reservation'?await pollWebReservation(latest):
          await pollImmediateWebOrder(latest,data?.orderAcceptance?.enabled===false);
        if(!active)return;
        // Android advances directly to its payment window after commercial
        // acceptance. The Integrador owns this timer, and repeated POSTs
        // preserve the original deadline rather than restarting the clock.
        if(result.kind==='immediate'&&result.stage==='APPROVED'){
          try{await beginImmediatePayment(result);}
          catch(error){if(active)setNotice(error instanceof Error?error.message:'No se pudo iniciar el pago.');}
        }
        if(result.kind==='immediate'&&result.stage==='PAYMENT_PENDING')
          await readWebPaymentWindow(result);
        if(active){
          if(result.kind==='immediate'&&result.stage==='CONFIRMED'&&
             !result.communicationClosed&&result.messages?.some(m=>
               ['entregado','pedido entregado'].includes(m.text.toLocaleLowerCase('es-PE')
                 .normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').trim().replace(/[.!]+$/,'').trim()))){
            // Backend verifies agent delivery before closing the chat; a failed close
            // must not falsely mark the communication closed.
            try{await closeDeliveredWebOrder(result);}catch{}
          }
          displaySession(result.stage==='CONFIRMED'&&result.communicationClosed?
            {...result,stage:'DELIVERED'}:result);setNotice('');
        }
      }catch(e){if(active)setNotice(e instanceof Error?e.message:'No fue posible actualizar la solicitud.');}
      finally{checking=false;}
    };
    void check();
    const timer=window.setInterval(()=>{void check();},5000);
    return ()=>{active=false;checkoutPollingKeys.delete(pollingKey);notifyPollingOwnership();window.clearInterval(timer);};
  },[session?.createKey,session?.stage,enabled,data?.orderAcceptance?.enabled]);
  const customerError=(message:string,fallback:string)=>/\b(?:HTTP|API|Integrador|servidor|endpoint|token|FORM|formulario|cotizaci[oó]n|JSON|WebSocket|interacci[oó]n|UUID)\b|\b[45]\d\d\b/i.test(message)?fallback:message;
  const run=async(work:()=>Promise<void>)=>{
    if(inFlight.current){setNotice('Ya se está procesando una operación. Revisa el estado del pedido antes de volver a enviarlo.');return;}
    inFlight.current=true;setBusy(true);setError('');setNotice('');
    try{await work();}catch(e){
      const message=e instanceof Error?e.message:'No se pudo completar la solicitud.';
      setError(customerError(message,'No pudimos continuar. Intenta nuevamente.'));
      console.warn('[B3 web checkout] Acción detenida antes de confirmar el pedido:',message);
      const saved=session?readWebOrder(session.createKey):readCheckoutSession();if(saved)displaySession(saved);
    }finally{inFlight.current=false;setBusy(false);}
  };
  const reverseKey=String(import.meta.env.VITE_B3_GEOAPIFY_KEY||'').trim();
  const biasStore=(data?.stores||[]).find(s=>typeof s.latitude==='number'&&typeof s.longitude==='number');
  const search=useDeliverySearch(step==='delivery'&&mode==='delivery',address,p=>{
    locationGeneration.current++;setLocating(false);setCoords(null);setValidatedKey('');setGpsError('');setDeliveryError('');
    setGpsPoint({latitude:p.latitude,longitude:p.longitude,accuracy:null});setAddress(p.address||'');setDistrict(p.district||'');setResolvedFields({address:!!p.address.trim(),district:!!p.district.trim()});
  },reverseKey,biasStore?{latitude:biasStore.latitude!,longitude:biasStore.longitude!}:undefined);
  const locate=()=>{
    if(mode!=='delivery'||!attentionReady||!availableDelivery)return;
    if(!navigator.geolocation){setGpsError('No podemos obtener tu ubicación desde este navegador.');return;}
    search.reset();setDeliveryError('');
    const generation=++locationGeneration.current;
    setLocating(true);setError('');setGpsError('');setCoords(null);setGpsPoint(null);setValidatedKey('');setResolvedFields({address:false,district:false});
    navigator.geolocation.getCurrentPosition(async pos=>{
      if(generation!==locationGeneration.current)return;
      setLocating(false);
      if(!Number.isFinite(pos.coords.latitude)||!Number.isFinite(pos.coords.longitude)||!Number.isFinite(pos.coords.accuracy)||pos.coords.accuracy>100){
        setGpsError('No pudimos localizarte con precisión. Intenta nuevamente desde el lugar de entrega.');return;
      }
      setGpsPoint({latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy});
      setAddress('');setDistrict('');
      if(!reverseKey){setGpsError('Completa tu dirección y distrito.');return;}
      setLocating(true);
      try{
        const result=await reverseDeliveryAddress(pos.coords.latitude,pos.coords.longitude,reverseKey);
        if(generation!==locationGeneration.current)return;
        if(!result||result.country_code!=='pe')throw Error('address unavailable');
        const street=typeof result.street==='string'?result.street:'';
        const number=typeof result.housenumber==='string'?result.housenumber:'';
        const districtName=[result.district,result.city,result.suburb].find(v=>typeof v==='string'&&v.trim()&&v.toLowerCase()!=='lima')||'';
        setAddress([street,number].filter(Boolean).join(' '));setDistrict(districtName);setResolvedFields({address:street.trim().length>=6,district:districtName.trim().length>=2});
        if(!street||!number||!districtName)setGpsError(!street?'Completa el nombre de la calle.':!number?'Añade el número de puerta en Referencia.':'Completa el distrito.');
      }catch{if(generation===locationGeneration.current)setGpsError('No pudimos encontrar tu dirección automáticamente. Puedes completarla manualmente.');}
      finally{if(generation===locationGeneration.current)setLocating(false);}
    },err=>{if(generation!==locationGeneration.current)return;setLocating(false);setGpsError(err.code===1?'Permite el acceso a tu ubicación en el navegador y vuelve a intentar.':'No pudimos obtener tu ubicación. Activa la ubicación de tu celular y vuelve a intentar.');},
    {enableHighAccuracy:true,timeout:20000,maximumAge:0});
  };
  const confirmDeliveryLocation=()=>{
    setDeliveryAttempted(true);
    setDeliveryError('');setError('');
    if(storeCheck.loading||locating||search.loading){setDeliveryError('Espera a que termine la búsqueda de tu ubicación.');return;}
    if(storeCheck.message||!availableDelivery){setDeliveryError(storeCheck.message||'No hay una sede disponible para delivery.');return;}
    if(!gpsPoint){setDeliveryError('Indica dónde deseas recibir tu pedido.');return;}
    if(address.trim().length<6||district.trim().length<2){setDeliveryError('Completa la dirección y el distrito para continuar.');return;}
    if(!data?.revision){setDeliveryError('No pudimos consultar la carta. Vuelve a cargarla.');return;}
    if(!validSchedule){setDeliveryError('Selecciona una fecha y hora válidas para tu pedido.');return;}
    const point={latitude:gpsPoint.latitude,longitude:gpsPoint.longitude};
    const key=JSON.stringify({cart:cart.map(x=>[x.key,x.productId,x.qty,x.unit,x.extras]),revision:data.revision,mode,address,district,reference,coords:point,storeId,schedule,date,time});
    const original=latestFingerprint.current;
    setGpsError('');
    void run(async()=>{
      try{
      const fresh=schedule==='later'
        ?await quoteWebReservation({data,cart,mode,date,time,storeId,coords:point,address,district,reference})
        :await validateWebCheckout({data,cart,mode,storeId,latitude:point.latitude,longitude:point.longitude});
      if(latestFingerprint.current!==original)throw Error('Tu dirección cambió. Confírmala nuevamente.');
      setCoords(point);
      if('agentCheckedAt' in fresh){setQuote(fresh);setReservationQuote(null);}
      else{setReservationQuote(fresh);setQuote(null);}
      setValidatedKey(key);
      }catch(e){
        if(latestFingerprint.current!==original)return;
        setCoords(null);setQuote(null);setReservationQuote(null);setValidatedKey('');
        const message=e instanceof Error?e.message:'No pudimos confirmar el delivery. Intenta nuevamente.';
        setDeliveryError(/fuera (?:de la |de )?cobertura/i.test(message)?'Tu dirección está fuera de nuestra zona de delivery. Puedes cambiar tu ubicación o recoger tu pedido en tienda.':customerError(message,'No pudimos confirmar tu dirección. Intenta nuevamente.'));
      }
    });
  };
  // Quotation has no commercial side effects. Calculate it automatically
  // on the way to the review screen and repeat it before the first CREATE.
  const getReviewQuote=async()=>{
    if(!data||!readyToValidate)throw Error(validationIssues[0]||'No se pudieron validar los datos del pedido.');
    setSubmitPhase('Comprobando disponibilidad y total…');
    const fresh=schedule==='later'
      ?await quoteWebReservation({data,cart,mode,date,time,storeId,coords,address,district,reference})
      :await validateWebCheckout({data,cart,mode,storeId,latitude:coords?.latitude,longitude:coords?.longitude});
    if(latestFingerprint.current!==fingerprint)throw Error('Tu pedido cambió. Revisa los datos antes de continuar.');
    return fresh;
  };
  const rememberQuote=(fresh:CheckoutQuote|ReservationQuote)=>{
    if('agentCheckedAt' in fresh){setQuote(fresh);setReservationQuote(null);}
    else{setReservationQuote(fresh);setQuote(null);}
    setValidatedKey(fingerprint);
  };
  const submit=()=>run(async()=>{
    if(!enabled||demoInCart||!data||!readyToValidate)throw Error(validationIssues[0]||'No se puede enviar el pedido.');
    if(session||readCheckoutSession())throw Error('Primero finaliza o cancela tu solicitud anterior.');
    const displayed=activeQuote;
    const fresh=await getReviewQuote();
    const changed=displayed
      ?displayed.storeId!==fresh.storeId||displayed.revision!==fresh.revision||
        Math.round(displayed.deliveryFeePen*100)!==Math.round(fresh.deliveryFeePen*100)
      :mode==='delivery'||fresh.deliveryFeePen!==0||fresh.storeId!==storeId;
    rememberQuote(fresh);
    // Never send an order for a fee or destination the customer has not seen.
    // Pickup at the chosen store with a zero fee can proceed on the same click.
    if(changed){
      setNotice(displayed?'La sede o tarifa cambió. Revisa el nuevo total y confirma el envío.':'Ya tenemos la tarifa y sede confirmadas. Revisa el total y confirma el envío.');
      return;
    }
    let prepared:B3WebSession;
    if('agentCheckedAt' in fresh){
      setSubmitPhase('Confirmando agente disponible…');
      await confirmImmediateAgentBeforeCreate(fresh);
      if(latestFingerprint.current!==fingerprint)throw Error('Tu pedido cambió. Revisa el total antes de enviarlo.');
      prepared=prepareImmediateWebOrder({data,cart,quote:fresh,mode,address,district,reference,
        name:person.name,phone:person.phone,email:person.email,note:person.note});
      displaySession(prepared);
      setSubmitPhase('Enviando solicitud al local…');
      displaySession(await submitImmediateWebOrder(prepared));
    }else{
      if(latestFingerprint.current!==fingerprint)throw Error('Tu pedido cambió. Revisa el total antes de enviarlo.');
      prepared=prepareWebReservation({data,cart,quote:fresh,mode,address,district,reference,
        coords,name:person.name,phone:person.phone,email:person.email,note:person.note});
      displaySession(prepared);
      setSubmitPhase('Enviando reserva al local…');
      displaySession(await submitImmediateWebOrder(prepared));
    }
  });
  const beginPayment=()=>run(async()=>{
    if(!session)throw Error('Solicitud no disponible.');
    if(session.kind==='reservation'){
      displaySession(await pollWebReservation(session));return;
    }
    displaySession(await beginImmediatePayment(session));
  });
  const pay=()=>run(async()=>{
    if(!session||!method||!session.paymentMethods.includes(method))throw Error('Elige un método de pago habilitado.');
    if(paymentRemaining===0)throw Error('El plazo de pago terminó. Revisa el estado de tu solicitud.');
    if(reservationPaymentBlocked)throw Error('El pago de reservas no está disponible. No realices pagos.');
    if(method==='cash'&&!cash.valid)throw Error('Ingresa un monto válido que cubra el total del pedido.');
    if(method==='card')throw Error('Tarjeta requiere una pasarela web validada.');
    if(method==='cash'){
      displaySession(await sendImmediatePayment(session,{method,cashAmount:cash.amountCents/100}));return;
    }
    if(!paymentImage)throw Error('La sede no publicó una imagen oficial de pago. No realices una transferencia sin datos verificados.');
    if(!receipt||!validReceipt)throw Error('Adjunta una imagen JPG, PNG o WebP de hasta 4 MB.');
    const imageUrl=await uploadWebReceipt(session,receipt);
    displaySession(await sendImmediatePayment(session,{method,imageUrl}));
    setReceipt(null);
  });
  const newOrder=()=>{
    if(trackingOverlay){onClose();return;}
    if(session&&!['CONFIRMED','DELIVERED','CANCELLED','EXPIRED','REJECTED'].includes(session.stage))return;
    clearFinishedWebSession();setSession(null);setQuote(null);setReservationQuote(null);
    setValidatedKey('');setMethod(null);setPaymentPanel('methods');setChatOpen(false);setReceipt(null);setError('');setNotice('');setStep('cart');
  };
  const cancel=()=>run(async()=>{
    if(!session)throw Error('No hay una solicitud activa.');
    if(session.stage==='CREATING'&&!session.interactionId&&!session.reservationId)
      throw Error('Antes de cancelar debemos recuperar la respuesta de creación para evitar una solicitud huérfana.');
    displaySession(await cancelWebOrder(session));
  });
  const sendImage=()=>run(async()=>{
    if(!session||!chatImage||chatImage.orderKey!==session.createKey)return;
    try{const updated=await sendWebOrderImage(session,chatImage.file,chatImage.key);chatAtBottom.current=true;try{await cacheChatImage(session.createKey+':'+chatImage.key,chatImage.file);}catch{/* remote delivery already confirmed */}displaySession(updated);setImageRevision(++localImageRevision.current);setChatImage(null);setChatImageError('');}
    catch(e){setChatImageError(e instanceof Error?e.message:'No se pudo enviar la imagen. Reintenta.');}
  });
  const chat=()=>run(async()=>{
    if(!session||!message.trim())return;
    chatAtBottom.current=true;displaySession(await sendWebOrderMessage(session,message));setMessage('');
  });
  const next=()=>{
    if(inFlight.current)return;
    if(step==='contact'){
      setContactAttempted(true);
      if(!validContact){
        setError('');
        const field=document.getElementById(nameError?'b3-contact-name':phoneError?'b3-contact-phone':'b3-contact-email');
        field?.focus();
        field?.scrollIntoView({block:'center',behavior:'smooth'});
        return;
      }
    }
    if(!valid||index>=3){
      setError(step==='delivery'?'Revisa la sede o completa la dirección y ubicación de entrega.':
        step==='contact'?'Completa nombre, apellido y celular para continuar.':'Selecciona un producto disponible.');
      return;
    }
    setError('');
    if(step==='delivery')setDelivery({mode,address:mode==='delivery'?[address.trim(),district.trim(),reference.trim()].filter(Boolean).join(' · '):'',
      storeId:mode==='pickup'?storeId:'',...(mode==='delivery'&&coords?{coords}:{})});
    setStep(steps[index+1]);
    if(step==='contact'&&!activeQuote){
      void run(async()=>{rememberQuote(await getReviewQuote());});
    }
  };
  const back=()=>{
    if(inFlight.current)return;
    if(step==='payment'&&session?.stage==='PAYMENT_PENDING'&&paymentPanel==='details'){
      setPaymentPanel('methods');return;
    }
    if(step==='payment'&&(session||trackingOverlay)){setChatOpen(false);onClose();return;}
    if(index===0)onClose();else setStep(steps[index-1]);
  };
  const allMessages=[
    ...(session?.messages||[]).map(x=>({id:x.id,text:(()=>{
      const cmd=x.text.toLocaleLowerCase('es-PE').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!]+$/,'').trim();
      if(['aceptar','acepto','aceptado','aceptada'].includes(cmd)){
        if(x.id===session?.approvalMessageId)return '¡Hola! Gracias por elegir Pollos B3. 🍗 Tu solicitud ha sido aceptada. Ya puedes continuar con el proceso de pago.';
        if(x.id===session?.paymentMessageId||(session?.paymentFormSent&&['CONFIRMED','DELIVERED'].includes(session.stage)&&session.paymentBaseline&&!session.paymentBaseline.includes(x.id)))return '¡Excelente! Tu pedido ha sido confirmado. Gracias por tu preferencia.';
      }
      if(['rechazar','rechazado','rechazada'].includes(cmd))return 'Lo sentimos, tu pedido ha sido rechazado. Esperamos poder atenderte pronto.';
      if(['en preparacion','preparacion','preparando','pedido en preparacion'].includes(cmd))return '🍗 Estamos preparando tu pedido.';
      if(['en camino','en despacho','despacho','despachado','salio a reparto','pedido en despacho'].includes(cmd))return session?.mode==='pickup'?'🍗 Tu pedido está listo para recoger.':'🛵 ¡Tu pedido está en camino!';
      if(['listo para recoger','pedido listo para recoger','listo para recojo','pedido listo para recojo'].includes(cmd))return '🍗 ¡Tu pedido está listo para recoger!';
      if(['entregado','pedido entregado'].includes(cmd))return '¡Gracias por elegir Pollos B3! Esperamos que disfrutes tu pedido.';
      return x.text;
    })(),createdAt:x.createdAt,agent:true,imageUrl:x.imageUrl})),
    ...(session?.outgoing||[]).map(x=>({...x,agent:false,imageUrl:localChatImages[x.id]||x.imageUrl})),
  ].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
  useEffect(()=>{
    if(!trackingOverlay)window.scrollTo({top:0,behavior:'instant'});
    mainRef.current?.scrollTo({top:0,behavior:'instant'});
  },[step,paymentScreen,paymentPanel]);
  useEffect(()=>{if(paymentScreen!=='payment')setPaymentPanel('methods');},[paymentScreen]);
  return <section className={'b3-ci-buyflow'+(step==='payment'?' b3-ci-buyflow--focused':'')} aria-label="Compra dentro de Carta">
    <header className="b3-ci-buyflow-head">
      <button type="button" aria-label="Volver" disabled={busy} onClick={back}><ArrowLeft size={22}/></button>
      <div><small>POLLOS B3 · TU PEDIDO</small><h1>{step==='payment'?paymentTitle[paymentScreen]:labels[step]}</h1></div>
      <button type="button" aria-label="Cerrar y regresar a Carta" disabled={busy} onClick={()=>{if(!inFlight.current)onClose();}}><X size={21}/></button>
    </header>
    <div className="b3-ci-buyflow-progress" aria-label={'Paso '+(index+1)+' de 4'}>
      {steps.map((s,i)=><span key={s} className={i<=index?'active':''}/>)}
    </div>
    <p className="b3-ci-step-caption" aria-live="polite">Paso {index+1} de 4 · {labels[step]}</p>
    <div className="b3-ci-buyflow-main" ref={mainRef}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={reduced?false:{opacity:0,x:14}} animate={{opacity:1,x:0}}
          exit={reduced?undefined:{opacity:0,x:-10}} transition={{duration:reduced?0:.18}}>
          {step==='cart'&&<>
            {!count&&<p className="b3-ci-buyflow-note">Todavía no agregaste productos.</p>}
            {cart.map(item=>{
              const photo=data?.products.find(p=>p.id===item.productId)?.imageUrl;
              return <article className="b3-ci-buyflow-item" key={item.key}>
                <div className="b3-ci-buyflow-thumb">{photo?<img src={photo} alt="" loading="lazy"/>:<span>B3</span>}</div>
                <div className="b3-ci-buyflow-item-text"><h2>{item.name}</h2>{item.variant.trim()&&!/^presentaci[oó]n$/i.test(item.variant.trim())&&<p>{item.variant}</p>}
                  {item.extras.length>0&&<small>{item.extras.join(' · ')}</small>}<strong>{soles(item.qty*item.unit)}</strong></div>
                <div className="b3-ci-buyflow-quantity">
                  <button type="button" aria-label={'Quitar '+item.name} onClick={()=>setQty(item.key,item.qty-1)} disabled={!!pending}><Minus size={15}/></button>
                  <b>{item.qty}</b>
                  <button type="button" aria-label={'Sumar '+item.name} onClick={()=>setQty(item.key,item.qty+1)} disabled={!!pending}><Plus size={15}/></button>
                </div>
              </article>;
            })}
            {!cart.length&&<div className="b3-ci-buyflow-empty"><ShoppingBag size={42}/><p>Descubre tu próximo antojo.</p>
              <button onClick={onClose}>Volver a la carta <ArrowRight size={16}/></button></div>}
            {!!cart.length&&!pending&&<button className="b3-ci-buyflow-clear" onClick={()=>{cart.forEach(item=>setQty(item.key,0));setPerson(v=>({...v,note:''}));}}>Vaciar pedido</button>}
            {!!cart.length&&!pending&&<div className="b3-ci-buyflow-fields b3-cart-observations">
              <label htmlFor="b3-order-note">Observaciones del pedido (opcional)
                <textarea id="b3-order-note" rows={3} maxLength={200} value={person.note}
                  onChange={e=>setPerson(v=>({...v,note:e.target.value}))} placeholder="Ej.: Sin ensalada, cremas aparte..."/>
              </label>
              <small className="b3-order-note-counter">{person.note.length}/200 caracteres</small>
            </div>}
          </>}
          {step==='delivery'&&<>
            
            <div className="b3-ci-buyflow-modes" role="group" aria-label="Modalidad">
              <button type="button" className={mode==='delivery'?'selected':''} aria-pressed={mode==='delivery'} onClick={()=>{setDeliveryError('');setMode('delivery');}}>
                <Truck size={24}/><b>Delivery</b><small>A tu dirección</small></button>
              <button type="button" className={mode==='pickup'?'selected':''} aria-pressed={mode==='pickup'} onClick={()=>{setDeliveryError('');setMode('pickup');}}>
                <Store size={24}/><b>Recojo</b><small>En el local</small></button>
            </div>
            <div className="b3-ci-buyflow-fields">
              <label>¿Cuándo lo necesitas?
                <select value={schedule} onChange={e=>{setDeliveryError('');setSchedule(e.target.value as 'now'|'later');}}>
                  <option value="now">Lo antes posible</option>
                  <option value="later">Programar fecha y hora</option>
                </select>
              </label>
              {schedule==='later'&&<>
                <label>Fecha<input type="date" value={date} onChange={e=>{setDeliveryError('');setDate(e.target.value);}} required/></label>
                <label>Hora<input type="time" value={time} onChange={e=>{setDeliveryError('');setTime(e.target.value);}} required/></label>
              </>}
            </div>
            {mode==='delivery'?<div className="b3-ci-buyflow-fields" key="delivery-address-form">
              {showDeliveryEditor&&<>
              <div style={{display:'grid',gap:8,padding:12,borderRadius:12,border:'1px solid '+(gpsPoint?'#38794e':'#ef3020'),background:gpsPoint?'#14221a':'#211716'}}>
                <div style={{display:'flex',gap:8,alignItems:'center'}}>{gpsPoint?<CheckCircle2 size={20} color="#4ade80"/>:<MapPin size={20} color="#ff4938"/>}<strong>{coords?'Dirección confirmada':gpsPoint?'Ubicación encontrada':'¿Dónde entregamos tu pedido?'}</strong></div>
                {!gpsPoint&&<small>Usa tu ubicación o escribe tu dirección.</small>}
                <button type="button" onClick={locate} disabled={locating||!attentionReady||!availableDelivery} aria-busy={locating} className={locating?"b3-location-searching":undefined} style={{display:'flex',justifyContent:'center',alignItems:'center',gap:8,minHeight:44,borderRadius:10,background:locating?'#b45309':gpsPoint?'transparent':'#e92314',color:'#fff',border:'1px solid '+(locating?'#fbbf24':gpsPoint?'#38794e':'#e92314'),fontWeight:700}}>
                  {locating?<span className="b3-ci-wait-spinner" aria-hidden="true"/>:<LocateFixed size={18}/>}
                  {locating?'Buscando tu dirección…':gpsPoint?'Actualizar ubicación':'Usar mi ubicación actual'}
                </button>
                {(gpsPoint||locating)&&search.searchEnabled&&<button type="button" onClick={()=>{locationGeneration.current++;search.reset();setLocating(false);setGpsPoint(null);setCoords(null);setValidatedKey('');setGpsError('');setDeliveryError('');setAddress('');setDistrict('');}} style={{minHeight:40,borderRadius:10,background:'transparent',border:'1px solid #777',color:'#fff'}}>Buscar otra dirección</button>}
                {gpsError&&<small role="status" style={{color:gpsPoint?'#ccc':'#ff7768'}}>{gpsError}</small>}
                {gpsPoint&&<div style={{display:'grid',gap:8,minWidth:0}}>
                  {search.config.embedKey?<iframe title="Ubicación de entrega en Google Maps" width="100%" height="240" style={{display:'block',width:'100%',minHeight:240,border:0,borderRadius:10,background:'#242424'}} loading="eager" referrerPolicy="no-referrer-when-downgrade" src={'https://www.google.com/maps/embed/v1/place?key='+encodeURIComponent(search.config.embedKey)+'&q='+encodeURIComponent(deliveryPlusCode(gpsPoint.latitude,gpsPoint.longitude))+'&center='+encodeURIComponent(gpsPoint.latitude+','+gpsPoint.longitude)+'&zoom=17&maptype=roadmap&language=es&region=pe'}/>:search.configStatus==='loading'?<small role="status">Cargando mapa…</small>:<div role="status" style={{display:'grid',gap:6}}><small>Mapa no disponible. Puedes continuar.</small><button type="button" onClick={search.reloadConfig} style={{minHeight:36,borderRadius:8,background:'transparent',border:'1px solid #777',color:'#fff'}}>Reintentar mapa</button></div>}
                </div>}
                {gpsPoint&&!search.config.embedKey&&<a style={{fontSize:12,color:'#ccc',textDecoration:'underline'}} href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(gpsPoint.latitude+','+gpsPoint.longitude)} target="_blank" rel="noopener noreferrer">Ver ubicación en el mapa</a>}
                {reverseKey&&gpsPoint&&<small style={{fontSize:10,color:'#aaa'}}> <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></small>}
                {reverseKey&&<details style={{fontSize:11,color:'#aaa'}}><summary>Privacidad de ubicación</summary>Usamos tu ubicación para calcular el delivery. <a href="/privacidad" target="_blank" rel="noopener noreferrer">Más información</a>.</details>}
              </div>
              <label>Dirección *<input autoComplete="street-address" readOnly={addressLocked} aria-readonly={addressLocked} className={addressLocked?"b3-location-locked":undefined} value={address} aria-invalid={deliveryAttempted&&address.trim().length<6}
                onChange={e=>{if(addressLocked)return;locationGeneration.current++;setLocating(false);setAddress(e.target.value);setCoords(null);setValidatedKey('');setDeliveryError('');if(search.searchEnabled&&(!gpsPoint||gpsPoint.accuracy===null)){setGpsPoint(null);search.edit();}}} placeholder="Calle, avenida y número en Santa Anita"/>
                
                {search.loading&&<small role="status" className="b3-address-search-status"><span className="b3-ci-wait-spinner" aria-hidden="true"/> Buscando dirección…</small>}
                {search.error&&<small role="status">{search.error}</small>}
                {search.suggestions.length>0&&<div style={{display:'grid',gap:6}}>{search.suggestions.map(s=><button type="button" key={s.id} onClick={()=>void search.select(s.id)} style={{textAlign:'left',padding:12,border:'1px solid #555',borderRadius:8,background:'#242424',color:'#fff'}}>{s.text}</button>)}<small>Direcciones por <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Geoapify</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a></small></div>}
                {deliveryAttempted&&address.trim().length<6&&<small role="alert" style={{color:'#ff4938'}}>Completa la calle y número de entrega.</small>}</label>
              <label>Distrito *<input autoComplete="address-level2" readOnly={districtLocked} aria-readonly={districtLocked} className={districtLocked?"b3-location-locked":undefined} value={district} aria-invalid={deliveryAttempted&&district.trim().length<2}
                onChange={e=>{if(districtLocked)return;locationGeneration.current++;setLocating(false);setDistrict(e.target.value);setCoords(null);setDeliveryError('');if(gpsPoint?.accuracy===null){setGpsPoint(null);search.edit();}}} placeholder="Distrito"/>
                {deliveryAttempted&&district.trim().length<2&&<small role="alert" style={{color:'#ff4938'}}>Ingresa tu distrito.</small>}</label>
              <label>Referencia (opcional)<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Número de puerta, piso o referencia"/></label>
              {activeQuote&&availableDelivery&&!storeCheck.loading&&<div className="b3-ci-buyflow-fields" role="status"><strong>Delivery disponible · {activeQuote.storeName||'Local confirmado'}</strong><span>Reparto: {soles(activeQuote.deliveryFeePen)}</span><strong>Total: {soles(total+activeQuote.deliveryFeePen)}</strong></div>}
              {deliveryError&&<div ref={deliveryErrorRef} role="alert" className="b3-ci-buyflow-error" style={{display:'grid',gap:10,padding:14,border:'1px solid #ef3020',borderRadius:12,background:'#211716'}}>
                {/fuera de nuestra zona de delivery/i.test(deliveryError)?<><strong>Estás fuera de nuestra zona de delivery</strong><p style={{margin:0}}>Elige otra dirección o recoge tu pedido.</p><button type="button" onClick={()=>{locationGeneration.current++;search.reset();setLocating(false);setGpsPoint(null);setCoords(null);setValidatedKey('');setGpsError('');setDeliveryError('');setAddress('');setDistrict('');}} style={{minHeight:44,borderRadius:10,background:'#e92314',color:'#fff',border:0}}>Cambiar ubicación</button><button type="button" onClick={()=>{locationGeneration.current++;search.reset();setLocating(false);setGpsPoint(null);setCoords(null);setValidatedKey('');setDeliveryError('');setGpsError('');setMode('pickup');}} style={{minHeight:44,borderRadius:10,background:'transparent',color:'#fff',border:'1px solid #777'}}>Recojo en tienda</button></>:<><strong>No se pudo confirmar la dirección</strong><p style={{margin:0}}>{deliveryError}</p></>}
              </div>}
              {gpsPoint&&!activeQuote&&attentionReady&&availableDelivery&&<button type="button" className="b3-ci-buyflow-clear" onClick={confirmDeliveryLocation} disabled={locating||busy||search.loading||storeCheck.loading||!availableDelivery} style={{border:'1px solid #e92314',background:'#e92314',borderRadius:10,minHeight:44,color:'#fff',fontWeight:700}} >{busy?'Calculando delivery…':'Confirmar dirección'}</button>}
              </>}
              <div aria-live="polite" style={{minHeight:24}}>
                {storeCheck.loading?<small>Consultando atención…</small>:!availableDelivery?<div role="status" style={{display:'grid',gap:12,padding:16,border:'1px solid #ef3020',borderRadius:14,background:'#211716'}}>
              <strong style={{display:'flex',alignItems:'center',gap:10}}><Truck size={24} color="#ff4938"/> Delivery no disponible</strong>
              <p style={{margin:0}}>{serviceNotice}</p>
              {availablePickup&&<button type="button" onClick={()=>{locationGeneration.current++;setLocating(false);setGpsPoint(null);setCoords(null);setGpsError('');setError('');setMode('pickup');}} style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,minHeight:48,borderRadius:10,background:'#e92314',color:'#fff',border:0,fontWeight:700}}><Store size={20}/> Cambiar a recojo</button>}
            </div>:null}
              </div>
            </div>:<div className="b3-ci-buyflow-fields">
              {storeCheck.loading?<small role="status">Consultando atención…</small>:!attentionReady?<p role="status">{serviceNotice}</p>:null}
              <label>Local de recojo<select value={storeId} onChange={e=>setStoreId(e.target.value)}>
                <option value="">Selecciona un local</option>
                {stores.map(s=><option key={s.id} value={s.id} disabled={storeCheck.loading||!!storeCheck.message||!eligible(s)}>{s.name} — {storeStatus(s)}</option>)}
              </select></label>
              <PickupDirections store={stores.find(s=>s.id===storeId)}/>
              {!storeCheck.loading&&!stores.some(eligible)&&<p>Recojo no disponible por el momento.</p>}
            </div>}
          </>}
          {step==='contact'&&<>
            <p className="b3-ci-buyflow-note">No necesitas crear una cuenta.</p>
            <div className="b3-ci-buyflow-fields">
              <label>Nombre y apellido *<input id="b3-contact-name" autoComplete="name" value={person.name}
                aria-required="true" aria-invalid={contactAttempted&&!!nameError} aria-describedby={contactAttempted&&nameError?'b3-name-error':undefined}
                style={contactAttempted&&nameError?{borderColor:'#ff4938'}:undefined}
                onChange={e=>setPerson(v=>({...v,name:e.target.value}))} placeholder="Nombre completo"/>
                {contactAttempted&&nameError&&<small id="b3-name-error" role="alert" style={{color:'#ff4938'}}>{nameError}</small>}</label>
              <label>Celular *<span style={{display:'flex',alignItems:'center',gap:8}}><span style={{whiteSpace:'nowrap'}}>🇵🇪 +51</span><input id="b3-contact-phone" inputMode="numeric" autoComplete="tel-national" value={person.phone}
                aria-required="true" aria-invalid={contactAttempted&&!!phoneError} aria-describedby={contactAttempted&&phoneError?'b3-phone-error':'b3-phone-count'}
                style={{flex:1,minWidth:0,...(contactAttempted&&phoneError?{borderColor:'#ff4938'}:{})}}
                onChange={e=>setPerson(v=>({...v,phone:e.target.value.replace(/^\+51/,'').replace(/\D/g,'').slice(0,9)}))} placeholder="9 dígitos"/></span>
                <small id="b3-phone-count" style={{textAlign:'right'}}>{person.phone.length}/9</small>
                {contactAttempted&&phoneError&&<small id="b3-phone-error" role="alert" style={{color:'#ff4938'}}>{phoneError}</small>}</label>
              <label>Correo (opcional)<input id="b3-contact-email" type="email" autoComplete="email" value={person.email}
                aria-invalid={contactAttempted&&!!emailError} aria-describedby={contactAttempted&&emailError?'b3-email-error':undefined}
                style={contactAttempted&&emailError?{borderColor:'#ff4938'}:undefined}
                onChange={e=>setPerson(v=>({...v,email:e.target.value}))} placeholder="correo@ejemplo.com"/>
                {contactAttempted&&emailError&&<small id="b3-email-error" role="alert" style={{color:'#ff4938'}}>{emailError}</small>}</label>
               
              
            </div>
          </>}
          {step==='payment'&&<>
            <section className="b3-ci-focus-stage" aria-label={paymentTitle[paymentScreen]} aria-live="polite">
              <div className="b3-ci-focus-stepper" aria-label="Etapas del pedido">
                {['Solicitud','Local',session?.paymentMethod==='cash'&&session.stage==='CONFIRMED'&&session.kind==='immediate'?'Método':'Pago','Entrega'].map((label,i)=>{
                  const current=paymentScreen==='review'?0:paymentScreen==='approval'?1:
                    paymentScreen==='opening'||paymentScreen==='payment'||paymentScreen==='verification'||paymentScreen==='reservationRegistered'?2:
                    paymentScreen==='delivered'?4:paymentScreen==='success'?3:1;
                  return <div key={label} className={i<current?'done':i===current?'current':''}>
                    <span>{i<current?'✓':i+1}</span><small>{label}</small>
                  </div>;
                })}
              </div>
              {paymentScreen==='review'&&<>
                <h2 className="b3-ci-focus-title">Revisa tu pedido</h2>
                <p className="b3-ci-focus-subtitle">El local confirmará tu pedido y luego el pago.</p>
                {schedule==='later'&&<p role="status">Pedido programado para {date} · {time}</p>}
                <div className="b3-ci-buyflow-summary b3-ci-focus-order">
                  {cart.map(x=><div key={x.key} className="b3-ci-buyflow-summary-product">
                    {data?.products.find(p=>p.id===x.productId)?.imageUrl?
                      <img src={data.products.find(p=>p.id===x.productId)!.imageUrl} alt="" loading="lazy"/>:
                      <span className="b3-ci-buyflow-product-placeholder" aria-hidden="true">B3</span>}
                    <span>{x.qty} × {x.name}</span><b>{soles(x.qty*x.unit)}</b>
                  </div>)}
                  {person.note.trim()&&<div className="b3-order-note-summary"><span>Observaciones del pedido</span><b>{person.note.trim()}</b></div>}
                  <div><span>Local</span><b>{storeName}</b></div>
                  <div><span>Reparto</span><b>{activeQuote?soles(activeQuote.deliveryFeePen):mode==='pickup'?soles(0):busy?'Calculando…':'Por confirmar'}</b></div>
                  <div><span>Total</span><b>{activeQuote?soles(total+activeQuote.deliveryFeePen):mode==='pickup'?soles(total):'Por confirmar'}</b></div>
                </div>
                {validationIssues.length>0&&<div className="b3-ci-buyflow-checklist" role="status">
                  <strong>Completa estos datos:</strong><ul>{validationIssues.map(x=><li key={x}>{x}</li>)}</ul>
                  <button type="button" onClick={()=>setStep(validationIssues.some(x=>/dirección|distrito|GPS|sede|fecha|hora/i.test(x))?'delivery':'contact')}>
                    Corregir datos <ArrowRight size={16}/></button>
                </div>}
                {activeQuote&&<p className="b3-ci-focus-good"><Check size={16}/> Disponible para solicitar.</p>}
                {!enabled&&<p role="alert">La compra web aún no está habilitada.</p>}
                {demoInCart&&<p role="alert">Los productos demostrativos no pueden comprarse.</p>}
              </>}
              {paymentScreen==='approval'&&session&&<>
                <div className="b3-ci-focus-hero">
                  <B3StateIllustration state="wait_first_form"/>
                  <h2>{stableStatus[session.stage]}</h2>
                  <p>El local está revisando tu pedido.</p>
                  {approvalRemaining!==null&&<div className="b3-ci-focus-countdown" role="timer">
                    {Math.floor(approvalRemaining/60)}:{String(approvalRemaining%60).padStart(2,'0')}
                    <small>Tiempo restante</small>
                  </div>}
                  {busy&&submitPhase&&<p>{submitPhase}</p>}
                </div>
                {pending&&<button type="button" className="b3-ci-focus-secondary b3-ci-cancel-action" disabled={busy} onClick={()=>{if(window.confirm("¿Deseas cancelar tu solicitud?"))void cancel();}}>
                  <X size={19}/> Cancelar solicitud</button>}
              </>}
              {paymentScreen==='opening'&&<div className="b3-ci-focus-hero">
                <div className="b3-ci-focus-symbol is-approved"><CheckCircle2 size={40}/></div>
                <h2>¡El local aceptó tu pedido!</h2><p>Estamos preparando los métodos de pago disponibles.</p>
                {busy&&<span className="b3-ci-wait-spinner b3-ci-wait-spinner--opening" role="status" aria-label="Cargando métodos de pago"/>}
              </div>}
              {paymentScreen==='payment'&&session&&paymentPanel==='methods'&&<>
                <h2 className="b3-ci-focus-title">Elige cómo pagar</h2>
                
                {reservationPaymentBlocked&&<div className="b3-ci-buyflow-error" role="alert"><strong>Pago no disponible</strong><p>No realices pagos. Consulta con el local o cancela tu reserva.</p><button type="button" className="b3-ci-focus-secondary b3-ci-cancel-action" disabled={busy} onClick={()=>{if(window.confirm('¿Cancelar esta reserva?'))cancel();}}><X size={19}/> Cancelar reserva</button></div>}
                <div className="b3-ci-buyflow-methods b3-ci-focus-methods">
                  {methods.map(m=><button key={m} type="button" disabled={m==='card'||busy}
                    className={method===m?'selected':''} aria-pressed={method===m}
                    onClick={()=>{setMethod(m);setReceipt(null);setCashExact(true);setCashAmount('');setError('');setPaymentPanel('details');}}>
                    {paymentArtworkFor(m)?<img className="b3-ci-payment-method-image"
                      src={paymentArtworkFor(m)!} alt="" loading="lazy"/>:<CreditCard size={22}/>}
                    <span>{methodLabel[m]}{reservationPaymentBlocked&&<small className="b3-ci-method-pending">No disponible</small>}</span><ArrowRight size={17}/>
                  </button>)}
                </div>
                {paymentRemaining!==null&&<p className="b3-ci-focus-time"><Clock3 size={16}/>
                  Tiempo de pago: {Math.floor(paymentRemaining/60)}:{String(paymentRemaining%60).padStart(2,'0')}</p>}
              </>}
              {paymentScreen==='payment'&&session&&paymentPanel==='details'&&<>
                <div className="b3-ci-focus-inline-title">
                  <h2 className="b3-ci-focus-title">{method==='cash'?'Pago en efectivo':method?'Pagar con '+methodLabel[method]:'Elige un método'}</h2>
                  <button type="button" className="b3-ci-focus-change" disabled={busy} onClick={()=>{setReceipt(null);setError('');setPaymentPanel('methods');}}>
                    Cambiar</button>
                </div>
                {method==='cash'&&<div className="b3-ci-buyflow-fields b3-ci-focus-cash">
                  <p>El efectivo se entrega al recibir o recoger el pedido.</p>
                  <div className="b3-ci-cash-choice" role="group" aria-label="Forma de pago en efectivo">
                    <button type="button" disabled={busy} aria-pressed={cashExact} onClick={()=>{setCashExact(true);setCashAmount('');}}>Monto exacto</button>
                    <button type="button" disabled={busy} aria-pressed={!cashExact} onClick={()=>setCashExact(false)}>Necesito vuelto</button>
                  </div>
                  {!cashExact&&<label>¿Con cuánto efectivo pagarás? (S/)
                    <input inputMode="decimal" disabled={busy} value={cashAmount} onChange={e=>setCashAmount(e.target.value)} placeholder="Ej. 50.00"/>
                  </label>}
                  <div className="b3-ci-cash-summary" aria-live="polite">
                    <div><span>Total del pedido</span><b>{soles(paymentTotal)}</b></div>
                    <div><span>Efectivo a entregar</span><b>{cash.valid?soles(cash.amountCents/100):'Por indicar'}</b></div>
                    <div><span>Tu vuelto</span><b>{cash.valid?soles(cash.changeCents/100):'—'}</b></div>
                  </div>
                  {!cash.valid&&!cashExact&&<p role="status">Ingresa un importe igual o superior al total, con hasta dos decimales.</p>}
                  {session.kind==='reservation'&&<p role="status">El pago de reservas no está disponible.</p>}
                </div>}
                {method&&['yape','plin'].includes(method)&&(session.kind==='reservation'?
                  <div className="b3-ci-buyflow-error" role="alert"><strong>Pago anticipado de reserva aún no disponible</strong><p>No realices transferencias. Consulta con el local.</p></div>:<>
                  <div className="b3-ci-pay-total"><span>Importe a pagar</span><strong>{soles(paymentTotal)}</strong></div>
                  {paymentImage?<PaymentArtwork url={paymentImage} label={methodLabel[method]}/>:<p role="alert" className="b3-ci-buyflow-error">No hay datos oficiales de este método. No efectúes pagos.</p>}
                  {paymentImage&&<div className="b3-ci-focus-receipt">
                    <label className={'b3-ci-focus-upload'+(receipt&&validReceipt?' has-file':'')}>
                      <UploadCloud size={22}/>
                      <span>{receipt?'Comprobante adjunto':'Adjuntar comprobante'}</span>
                      <small>{validReceipt?'Listo para enviar':'Imagen JPG, PNG o WebP · hasta 4 MB'}</small>
                      <input type="file" disabled={busy||paymentRemaining===0} accept="image/jpeg,image/png,image/webp"
                        onChange={e=>{const file=e.target.files?.[0]||null;if(file&&(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<=0||file.size>4*1024*1024)){setReceipt(null);setError('Elige una imagen JPG, PNG o WebP de hasta 4 MB.');e.target.value='';return;}setError('');setReceipt(file);}}/>
                    </label>
                    {receiptPreview&&validReceipt&&<div className="b3-ci-focus-preview" role="status">
                      <img src={receiptPreview} alt="Vista previa del comprobante"/>
                      <span><CheckCircle2 size={16}/> Comprobante listo</span>
                    </div>}
                  </div>}
                </>)}
                {session.kind==='reservation'&&<button type="button" className="b3-ci-focus-secondary b3-ci-cancel-action" disabled={busy} onClick={()=>{if(window.confirm('¿Cancelar esta reserva?'))cancel();}}><X size={19}/> Cancelar reserva</button>}
                {paymentRemaining!==null&&<p className="b3-ci-focus-time"><Clock3 size={16}/>
                  Tiempo restante: {Math.floor(paymentRemaining/60)}:{String(paymentRemaining%60).padStart(2,'0')}</p>}
              </>}
              {paymentScreen==='verification'&&session&&<div className="b3-ci-focus-hero">
                {session.paymentMethod==='cash'?<B3StateIllustration state="wait_first_form"/>:<B3StateIllustration state="wait_payment"/>}
                <h2>{session.stage==='PAYMENT_UNCERTAIN'?'Verificando el envío':
                  session.kind==='reservation'?'Estado de pago sin verificar':
                  session.paymentMethod==='yape'||session.paymentMethod==='plin'?
                  'Comprobante enviado':session.paymentMethod==='cash'?'Esperando confirmación del pedido':'Pago enviado a validación'}</h2>
                <p>{session.stage==='PAYMENT_UNCERTAIN'?
                  'No confirmamos la recepción. Reintenta sin realizar otro pago.':
                  session.kind==='reservation'?
                  'Pago pendiente de confirmación. Consulta con el local antes de pagar.':
                  session.paymentMethod==='cash'?'El local está confirmando tu pedido. Pagarás en efectivo al recibirlo o recogerlo.':'Estamos verificando tu pago.'}</p>
              </div>}
              {paymentScreen==='reservationRegistered'&&session&&<div className="b3-ci-focus-hero">
                <div className="b3-ci-focus-symbol"><Clock3 size={40}/></div>
                <h2>Reserva registrada</h2>
                <p>Tu reserva está registrada. El pago aún no está confirmado.</p>
                <p>Consulta con el local antes de pagar.</p>
                <button type="button" className="b3-ci-focus-orders" disabled={busy} onClick={onTracking||onClose}>Seguir mi pedido <ArrowRight size={18}/></button>
              </div>}
              {paymentScreen==='success'&&session&&<p role="status">{deliveryProgress(session)>=2.5?(session.mode==='pickup'?'Listo para recoger':'En camino'):deliveryProgress(session)>=2?'En preparación':'Pedido confirmado'}</p>}
              {paymentScreen==='success'&&<div className="b3-ci-focus-hero">
                {session?.paymentMethod==='cash'?<B3StateIllustration state="order_confirmed"/>:<B3StateIllustration state="payment_confirmed"/>}
                <h2>{session?.paymentMethod==='cash'?'¡Pedido confirmado!':session?.date?'¡Reserva confirmada!':'¡Pago confirmado!'}</h2>
                <p>{session?.paymentMethod==='cash'?'Tu pedido ha sido confirmado por el local. Pagarás en efectivo al recibirlo o recogerlo.':session?.date?'Consulta el estado en Mis pedidos.':'Gracias por tu compra.'}</p>
                <button type="button" className="b3-ci-focus-orders" disabled={busy} onClick={onTracking||onClose}>Seguir mi pedido <ArrowRight size={18}/></button>
              {session&&<ConfirmedPreparation order={session} store={storeCheck.stores.find(x=>x.id===session.storeId)??data?.stores.find(x=>x.id===session.storeId)}/>}
              {session?.mode==='pickup'&&<PickupDirections store={data?.stores.find(x=>x.id===session.storeId)??storeCheck.stores.find(x=>x.id===session.storeId)}/>}
               </div>}
              {paymentScreen==='delivered'&&session&&<div className="b3-ci-focus-hero">
                <B3StateIllustration state="request_cancelled"/>
                <h2>¡Pedido entregado!</h2>
                <p>El local confirmó la entrega. ¡Gracias por elegir Pollos B3!</p>
                <button type="button" className="b3-ci-focus-orders" disabled={busy} onClick={onTracking||onClose}>Seguir mi pedido <ArrowRight size={18}/></button>
              </div>}
              {paymentScreen==='delivered'&&session&&<B3DeliveredSurvey key={session.createKey} order={session}/>}
              {paymentScreen==='stopped'&&session&&<div className="b3-ci-focus-hero">
                {productsUnconfirmed?<B3StateIllustration state="products_unconfirmed"/>:
                  session.stage==='CANCELLED'?<B3StateIllustration state="request_cancelled"/>:
                  <div className="b3-ci-focus-symbol"><ShieldCheck size={36}/></div>}
                <h2>{productsUnconfirmed?'No pudimos confirmar tu pedido':stableStatus[session.stage]}</h2>
                <p>{productsUnconfirmed?'Lo sentimos, en esta ocasión no podemos atender tu pedido. Te invitamos a revisar nuestra carta y elegir otras opciones.':'Esta solicitud ha terminado. Puedes preparar otro pedido.'}</p>
              </div>}
              {canChat&&unread>0&&<p className="b3-chat-new-notice" role="status">¡Tienes un mensaje!</p>}
              {canChat&&<button type="button" className={"b3-ci-focus-chat-open"+(unread?" has-unread":"")} onClick={()=>{setUnread(0);setChatOpen(true);}}>
                <MessageCircle size={19}/> Chatear con el local
                {unread>0?<span role="status" className="b3-chat-unread">{unread} {unread===1?"nuevo":"nuevos"}</span>:null}
              </button>}
              {notice&&<p role="status" className="b3-ci-focus-notice">{notice}</p>}
              {error&&<div role="alert" className="b3-ci-buyflow-error">
                {deliveryUnavailable&&<B3StateIllustration state="delivery_unavailable"/>}
                <strong>No se pudo continuar</strong><p>{error}</p>
              </div>}
            </section>
          </>}
        </motion.div>
      </AnimatePresence>
    </div>
    <footer className="b3-ci-buyflow-footer">
      <div><span>{step==='payment'||activeQuote?'Total del pedido':'Subtotal'}</span>
        <strong>{step==='payment'&&!session&&!activeQuote&&mode==='delivery'?'Por confirmar':soles(session?session.subtotal+session.deliveryFeePen:
          activeQuote?total+activeQuote.deliveryFeePen:total)}</strong></div>
      {step==='payment'?
        !session?(
          <button type="button" disabled={busy||!enabled||!readyToValidate||demoInCart||(mode==='delivery'&&!activeQuote)} onClick={submit}>
            {busy?(submitPhase||'Comprobando…'):!enabled?'Compra no habilitada':readyToValidate?'Enviar pedido':'Completa tus datos'} <ArrowRight size={18}/>
          </button>):
        paymentScreen==='approval'?(
          ['PREPARED','CREATING','FORM_UNCERTAIN'].includes(session.stage)?
          <button type="button" disabled={busy} onClick={()=>run(async()=>{
            displaySession(session.kind==='reservation'?await submitWebReservation(session):
              await submitImmediateWebOrder(session));
          })}>Recuperar la solicitud <ArrowRight size={18}/></button>:
          <button type="button" disabled><span className="b3-ci-wait-spinner" aria-hidden="true"/> Esperando respuesta del local</button>
        ):
        paymentScreen==='opening'?
          <button type="button" disabled={busy} onClick={beginPayment}>
            {busy?'Abriendo pago…':'Continuar al pago'} <ArrowRight size={18}/></button>:
        paymentScreen==='payment'?(
          paymentPanel==='methods'?
            <button type="button" disabled><CreditCard size={18}/> Elige un método arriba</button>:
            <button type="button" disabled={busy||!method||method==='card'||paymentRemaining===0||reservationPaymentBlocked||
              (method==='cash'&&!cash.valid)||(['yape','plin'].includes(method)&&(!paymentImage||!validReceipt))}
              onClick={pay}>
              {busy?'Procesando…':reservationPaymentBlocked?'Pago no disponible':
                method==='cash'?(session.kind==='reservation'?'Confirmar efectivo al recibir':'Confirmar efectivo y vuelto'):'Enviar comprobante'}
              <ArrowRight size={18}/>
            </button>
        ):
        paymentScreen==='verification'?(
          session.stage==='PAYMENT_UNCERTAIN'?
            <button type="button" disabled={busy} onClick={()=>run(async()=>
              displaySession(await retryUncertainPaymentForm(session)))}>
              Reintentar sin duplicar el pago <ArrowRight size={18}/></button>:
            <button type="button" disabled><span className="b3-ci-wait-spinner" aria-hidden="true"/> {session.paymentMethod==='cash'?'Esperando confirmación del pedido':'Esperando validación del pago'}</button>
        ):
        paymentScreen==='delivered'?
          <button type="button" onClick={newOrder}><ShoppingBag size={18}/> Hacer otro pedido</button>:
        paymentScreen==='reservationRegistered'?
          <button type="button" disabled><Clock3 size={18}/> Pago pendiente</button>:
        paymentScreen==='success'?
          <button type="button" onClick={onClose}><ShoppingBag size={18}/> Volver a la carta</button>:
          <button type="button" onClick={newOrder}>Preparar nuevo pedido <ArrowRight size={18}/></button>:
        <button type="button" disabled={busy||(step!=='contact'&&!valid)||!!pending} onClick={next}>
          {step==='cart'?'Continuar compra':step==='delivery'?'Continuar con mis datos':'Revisar pedido'}
          <ArrowRight size={18}/>
        </button>}
      {step==='payment'&&busy&&submitPhase&&<small role="status">{submitPhase}</small>}
      {step==='payment'&&<small>El pedido y el pago requieren confirmación de Pollos B3.</small>}
    </footer>
    {chatOpen&&canChat&&<div className="b3-ci-chat-modal" role="presentation">
      <button type="button" className="b3-ci-chat-backdrop" aria-label="Cerrar conversación"
        onClick={()=>setChatOpen(false)}/>
      <section className="b3-ci-chat-panel" role="dialog" aria-modal="true" aria-label="Conversación con el agente">
        <header><strong>Conversación con el agente</strong>
          <button type="button" aria-label="Cerrar chat" onClick={()=>setChatOpen(false)}><X size={22}/></button>
        </header>
        <div className="b3-ci-chat-messages" ref={chatListRef} onScroll={e=>{const el=e.currentTarget;chatAtBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;}} aria-live="polite">
          {allMessages.length?allMessages.map(m=><div key={m.id} className={m.agent?'agent':'customer'}>
            <strong>{m.agent?'Agente B3':'Tú'}</strong>
            {(!m.imageUrl||m.text!=='Imagen adjunta')&&<p>{m.text}</p>}
            {m.imageUrl&&<a href={m.imageUrl} target="_blank" rel="noopener noreferrer"
              className="b3-ci-buyflow-chat-media">
              <img src={m.imageUrl} alt="Imagen compartida en la conversación" onLoad={()=>{if(chatAtBottom.current)scrollChatBottom();}}/>
              <span>Ampliar imagen</span></a>}
            <small className="b3-chat-time">{new Date(m.createdAt).toLocaleTimeString("es-PE",{hour:"numeric",minute:"2-digit",timeZone:"America/Lima"})}</small>
          </div>):<p>El chat estará disponible durante la atención del pedido.</p>}
        </div>
        {chatImageError&&<p role="alert" style={{color:'#ff7770',padding:'0 12px'}}>{chatImageError}</p>}
        <div className="b3-ci-chat-compose b3-chat-composer-v2">
          {chatImage&&<div className="b3-chat-thumbnail"><img src={chatImage.preview} alt="Vista previa"/><button type="button" aria-label="Retirar imagen" disabled={busy} onClick={()=>{setChatImage(null);setChatImageError('');}}><X size={16}/></button></div>}
          <textarea aria-label="Mensaje" value={message} maxLength={8000} rows={1} placeholder="Escribe un mensaje..." onChange={e=>setMessage(e.target.value)} onInput={e=>{const el=e.currentTarget;el.style.height='auto';el.style.height=Math.min(el.scrollHeight,120)+'px';}}/>
          <div className="b3-chat-toolbar">
            <div className="b3-chat-attachment-wrap">
              <button type="button" className="b3-chat-plus" aria-label="Adjuntar imagen" aria-expanded={attachmentMenu} disabled={busy||!!chatImage} onClick={()=>setAttachmentMenu(v=>!v)}>{attachmentMenu?<X size={24}/>:<Plus size={24}/>}</button>
              {attachmentMenu&&<div className="b3-chat-attachment-menu">
                {(['camera','photos'] as const).map(source=><label key={source}>{source==='camera'?<Camera size={22}/>:<Image size={22}/>} {source==='camera'?'Cámara':'Fotos'}<input type="file" accept="image/jpeg,image/png,image/webp" capture={source==='camera'?'environment':undefined} onChange={e=>{
                  const file=e.target.files?.[0];e.target.value='';setAttachmentMenu(false);
                  if(!file||!session)return;
                  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<12||file.size>5*1024*1024){setChatImageError('Selecciona JPG, PNG o WebP de hasta 5 MB.');return;}
                  setChatImageError('');setChatImage({file,key:crypto.randomUUID(),preview:URL.createObjectURL(file),orderKey:session.createKey});
                }}/></label>)}
              </div>}
            </div>
            <button type="button" className="b3-chat-send-round" aria-label={chatImage?'Enviar imagen':'Enviar mensaje'} disabled={busy||(!chatImage&&!message.trim())} onClick={chatImage?sendImage:chat}>{busy?<span className="b3-chat-send-spinner"/>:<ArrowUp size={24}/>}</button>
          </div>
        </div>
      </section>
    </div>}
  </section>;
}
