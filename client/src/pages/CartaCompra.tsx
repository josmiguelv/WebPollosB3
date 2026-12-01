import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, CreditCard, MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Store, Truck, UploadCloud, X } from 'lucide-react';
import { soles } from '@/lib/storefront/catalog';
import { validateWebCheckout, confirmImmediateAgentBeforeCreate, type CheckoutQuote } from '@/lib/storefront/web-checkout-validation';
import { isWebOrderingEnabled } from '@/lib/storefront/web-qa-config';
import {
  readWebSession, clearFinishedWebSession, prepareImmediateWebOrder, submitImmediateWebOrder,
  pollImmediateWebOrder, beginImmediatePayment, uploadWebReceipt, sendImmediatePayment,
  readWebPaymentWindow, cancelWebOrder, sendWebOrderMessage, closeDeliveredWebOrder,
  retryUncertainPaymentForm,
  type B3WebSession, type B3Method,
} from '@/lib/storefront/web-commerce-client';
import {
  quoteWebReservation, prepareWebReservation, submitWebReservation,
  pollWebReservation, selectWebReservationPayment, type ReservationQuote,
} from '@/lib/storefront/web-reservations-client';
import type { B3Catalog } from '@/lib/storefront/catalog';
import type { CartItem, Delivery } from './Home';
import { B3CustomerActions } from './B3CustomerActions';
import './carta-compra.css';

type Step = 'cart' | 'delivery' | 'contact' | 'payment';
const steps: Step[] = ['cart','delivery','contact','payment'];
const labels:Record<Step,string> = {
  cart:'Mi pedido', delivery:'Entrega o recojo', contact:'Tus datos', payment:'Resumen y pago',
};
const methodLabel:Record<B3Method,string>={yape:'Yape',plin:'Plin',cash:'Efectivo',card:'Tarjeta'};
type Props={cart:CartItem[];total:number;data:B3Catalog|null;delivery:Delivery;demo:boolean;
  setQty:(key:string,qty:number)=>void;setDelivery:(delivery:Delivery)=>void;onClose:()=>void};
export function CartaCompra({cart,total,data,delivery,demo,setQty,setDelivery,onClose}:Props){
  const [step,setStep]=useState<Step>('cart');
  const [mode,setMode]=useState<'delivery'|'pickup'>(delivery.mode);
  const [schedule,setSchedule]=useState<'now'|'later'>('now');
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [address,setAddress]=useState(delivery.address);
  const [district,setDistrict]=useState('');
  const [reference,setReference]=useState('');
  const [storeId,setStoreId]=useState(delivery.storeId);
  const [coords,setCoords]=useState<{latitude:number;longitude:number}|null>(delivery.coords??null);
  const [person,setPerson]=useState({name:'',phone:'',email:'',note:''});
  const [quote,setQuote]=useState<CheckoutQuote|null>(null);
  const [reservationQuote,setReservationQuote]=useState<ReservationQuote|null>(null);
  const [validatedKey,setValidatedKey]=useState('');
  const [session,setSession]=useState<B3WebSession|null>(()=>readWebSession());
  const [method,setMethod]=useState<B3Method|null>(null);
  const [paymentPanel,setPaymentPanel]=useState<'methods'|'details'>('methods');
  const [chatOpen,setChatOpen]=useState(false);
  const [cashAmount,setCashAmount]=useState('');
  const [receipt,setReceipt]=useState<File|null>(null);
  const [receiptPreview,setReceiptPreview]=useState<string|null>(null);
  const [message,setMessage]=useState('');
  const [clock,setClock]=useState(Date.now());
  const [locating,setLocating]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [submitPhase,setSubmitPhase]=useState('');
  const inFlight=useRef(false);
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
  const stores=(data?.stores||[]).filter(s=>s.available!==false&&s.pickupEnabled!==false&&(schedule==='later'||s.open!==false));
  const store=stores.find(s=>s.id===storeId);
  const fingerprint=JSON.stringify({
    cart:cart.map(x=>[x.key,x.productId,x.qty,x.unit,x.extras]),
    revision:data?.revision,mode,address,district,reference,coords,storeId,schedule,date,time,
  });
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
  const validDestination=mode==='pickup'?!!store:
    address.trim().length>=6&&district.trim().length>=2&&!!coords;
  const contactParts=person.name.trim().replace(/\s+/g,' ').split(' ');
  const validContact=contactParts.length>=2&&contactParts[0].length>=2&&contactParts.slice(1).join(' ').length>=2&&
    contactParts[0].length<=60&&contactParts.slice(1).join(' ').length<=60&&
    (/^9\d{8}$/.test(person.phone.trim())||schedule==='now'&&/^\+[1-9]\d{6,14}$/.test(person.phone.trim()))&&
    (!person.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email.trim()));
  const valid=step==='cart'?count>0:step==='delivery'?validDestination:step==='contact'?validContact:false;
  const validationIssues:string[]=[];
  if(!data?.revision)validationIssues.push('No se ha cargado una carta oficial con revisión válida.');
  if(!cart.length)validationIssues.push('Agrega un producto al carrito.');
  if(demoInCart)validationIssues.push('Retira los productos de demostración del carrito.');
  if(mode==='pickup'&&!store)validationIssues.push('Selecciona una sede habilitada para recojo.');
  if(mode==='delivery'){
    if(address.trim().length<6)validationIssues.push('Completa la dirección de entrega.');
    if(district.trim().length<2)validationIssues.push('Completa el distrito.');
    if(!coords)validationIssues.push('Confirma la ubicación GPS desde el paso Entrega.');
  }
  if(schedule==='later'&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
    validationIssues.push('Selecciona la fecha y hora del pedido programado.');
  if(contactParts.length<2||contactParts[0].length<2||contactParts.slice(1).join(' ').length<2||
    contactParts[0].length>60||contactParts.slice(1).join(' ').length>60)
    validationIssues.push('Ingresa nombre y apellido completos (mínimo 2 letras cada uno).');
  if(!(/^9\d{8}$/.test(person.phone.trim())||schedule==='now'&&/^\+[1-9]\d{6,14}$/.test(person.phone.trim())))
    validationIssues.push('Revisa el teléfono: nueve dígitos peruanos o prefijo internacional válido.');
  if(person.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(person.email.trim()))
    validationIssues.push('Revisa el correo electrónico.');
  const readyToValidate=validationIssues.length===0;
  const pending=session&&!['CONFIRMED','CANCELLED','EXPIRED','REJECTED'].includes(session.stage);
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
    session.stage==='APPROVED'?'opening':
    session.stage==='PAYMENT_PENDING'?'payment':
    ['PAYMENT_UNCERTAIN','AWAITING_VERIFICATION'].includes(session.stage)?'verification':
    session.stage==='CONFIRMED'?'success':'stopped';
  const paymentTitle:Record<string,string>={
    review:'Revisar pedido',approval:'Confirmación del local',opening:'Pedido aceptado',
    payment:'Elegir y pagar',verification:'Validando el pago',success:'Pedido confirmado',
    stopped:'Estado del pedido',
  };
  const storeName=session?
    (data?.stores.find(x=>x.id===session.storeId)?.name||'Local seleccionado'):
    activeQuote?.storeName||store?.name||'Por confirmar';
  const stableStatus:Record<string,string>={
    PREPARED:'Solicitud preparada',CREATING:'Registrando solicitud',
    FORM_UNCERTAIN:'Verificando la entrega del formulario',
    WAITING_APPROVAL:'Esperando la respuesta del agente',
    APPROVED:'Pedido aprobado para continuar',
    PAYMENT_PENDING:'Selecciona el medio de pago',
    PAYMENT_UNCERTAIN:'Verificando recepción del comprobante o formulario',
    AWAITING_VERIFICATION:'Esperando validación del pago',
    CONFIRMED:'Pedido confirmado',REJECTED:'Solicitud rechazada',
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
    if(['REJECTED','EXPIRED','CANCELLED'].includes(session.stage))return;
    let active=true,checking=false;
    const check=async()=>{
      if(checking)return;checking=true;
      try{
        const latest=readWebSession();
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
          displaySession(result);setNotice('');
        }
      }catch(e){if(active)setNotice(e instanceof Error?e.message:'No fue posible actualizar la solicitud.');}
      finally{checking=false;}
    };
    void check();
    const timer=window.setInterval(()=>{void check();},5000);
    return ()=>{active=false;window.clearInterval(timer);};
  },[session?.createKey,session?.stage,enabled,data?.orderAcceptance?.enabled]);
  const run=async(work:()=>Promise<void>)=>{
    if(inFlight.current){setNotice('Ya se está procesando una operación. Revisa el estado del pedido antes de volver a enviarlo.');return;}
    inFlight.current=true;setBusy(true);setError('');setNotice('');
    try{await work();}catch(e){
      const message=e instanceof Error?e.message:'No se pudo completar la solicitud.';
      setError(message);
      console.warn('[B3 web checkout] Acción detenida antes de confirmar el pedido:',message);
      const saved=readWebSession();if(saved)displaySession(saved);
    }finally{inFlight.current=false;setBusy(false);}
  };
  const locate=()=>{
    if(!navigator.geolocation){setError('Tu navegador no admite ubicación.');return;}
    setLocating(true);setError('');
    navigator.geolocation.getCurrentPosition(pos=>{
      setCoords({latitude:pos.coords.latitude,longitude:pos.coords.longitude});setLocating(false);
    },()=>{setLocating(false);setError('Debes permitir la ubicación en el punto de entrega para validar el reparto.');},
    {enableHighAccuracy:true,timeout:12000,maximumAge:0});
  };
  const validate=()=>run(async()=>{
    if(!data||!readyToValidate)throw Error(validationIssues[0]||'No se pudieron validar los datos del pedido.');
    setQuote(null);setReservationQuote(null);setMethod(null);setPaymentPanel('methods');setValidatedKey('');
    if(schedule==='later'){
      const q=await quoteWebReservation({data,cart,mode,date,time,storeId,coords,address,district,reference});
      setReservationQuote(q);
    }else{
      const q=await validateWebCheckout({data,cart,mode,storeId,latitude:coords?.latitude,longitude:coords?.longitude});
      setQuote(q);
    }
    setValidatedKey(fingerprint);
  });
  const submit=()=>run(async()=>{
    setSubmitPhase('Preparando solicitud comercial…');
    console.info('[B3 web checkout] Solicitud iniciada', {mode,schedule,quoteReady:!!activeQuote});
    if(!enabled||demoInCart||!data||!activeQuote)throw Error('No se ha validado el pedido.');
    if(session&&!['REJECTED','CANCELLED','EXPIRED'].includes(session.stage))
      throw Error('Primero finaliza o cancela tu solicitud anterior.');
    let prepared:B3WebSession;
    if(schedule==='later'){
      if(!currentReservationQuote)throw Error('Vuelve a validar el horario de reserva.');
      prepared=prepareWebReservation({data,cart,quote:currentReservationQuote,mode,address,district,reference,
        coords,name:person.name,phone:person.phone,email:person.email});
      displaySession(prepared);
      setSubmitPhase('Enviando reserva al Integrador…');
      displaySession(await submitWebReservation(prepared));
    }else{
      if(!currentQuote)throw Error('Vuelve a validar la cotización.');
      setSubmitPhase('Verificando agente conectado antes de enviar…');
      await confirmImmediateAgentBeforeCreate(currentQuote);
      prepared=prepareImmediateWebOrder({data,cart,quote:currentQuote,mode,address,district,reference,
        name:person.name,phone:person.phone,email:person.email,note:person.note});
      displaySession(prepared);
      setSubmitPhase('Creando interacción y enviando formulario al agente…');
      displaySession(await submitImmediateWebOrder(prepared));
    }
  });
  const beginPayment=()=>run(async()=>{
    if(!session||session.kind!=='immediate')throw Error('Solicitud no disponible.');
    displaySession(await beginImmediatePayment(session));
  });
  const pay=()=>run(async()=>{
    if(!session||!method||!session.paymentMethods.includes(method))throw Error('Elige un método de pago habilitado.');
    if(session.kind==='reservation'){
      displaySession(await selectWebReservationPayment(session,method));return;
    }
    if(method==='card')throw Error('Tarjeta requiere una pasarela web validada.');
    if(method==='cash'){
      const amount=Number(cashAmount.replace(',','.'));
      if(!Number.isFinite(amount)||amount<session.subtotal+session.deliveryFeePen)
        throw Error('Ingresa el monto de efectivo con el que pagarás.');
      displaySession(await sendImmediatePayment(session,{method,cashAmount:amount}));return;
    }
    if(!paymentImage)throw Error('La sede no publicó una imagen oficial de pago. No realices una transferencia sin datos verificados.');
    if(!receipt)throw Error('Adjunta el comprobante de Yape o Plin antes de continuar.');
    const imageUrl=await uploadWebReceipt(session,receipt);
    displaySession(await sendImmediatePayment(session,{method,imageUrl}));
    setReceipt(null);
  });
  const newOrder=()=>{
    if(session&&!['CONFIRMED','CANCELLED','EXPIRED','REJECTED'].includes(session.stage))return;
    clearFinishedWebSession();setSession(null);setQuote(null);setReservationQuote(null);
    setValidatedKey('');setMethod(null);setPaymentPanel('methods');setChatOpen(false);setReceipt(null);setError('');setNotice('');setStep('cart');
  };
  const cancel=()=>run(async()=>{
    if(!session)throw Error('No hay una solicitud activa.');
    if(session.stage==='CREATING'&&!session.interactionId&&!session.reservationId)
      throw Error('Antes de cancelar debemos recuperar la respuesta de creación para evitar una solicitud huérfana.');
    displaySession(await cancelWebOrder(session));
  });
  const chat=()=>run(async()=>{
    if(!session||!message.trim())return;
    displaySession(await sendWebOrderMessage(session,message));setMessage('');
  });
  const next=()=>{
    if(!valid||index>=3){
      setError(step==='delivery'?'Revisa la sede o completa la dirección y ubicación de entrega.':
        step==='contact'?'Completa nombre, apellido y celular para continuar.':'Selecciona un producto disponible.');
      return;
    }
    setError('');
    if(step==='delivery')setDelivery({mode,address:mode==='delivery'?[address.trim(),district.trim(),reference.trim()].filter(Boolean).join(' · '):'',
      storeId:mode==='pickup'?storeId:'',...(mode==='delivery'&&coords?{coords}:{})});
    setStep(steps[index+1]);
  };
  const back=()=>{
    if(step==='payment'&&session?.stage==='PAYMENT_PENDING'&&paymentPanel==='details'){
      setPaymentPanel('methods');return;
    }
    if(step==='payment'&&pending){setChatOpen(false);return;}
    if(index===0)onClose();else setStep(steps[index-1]);
  };
  const allMessages=[
    ...(session?.messages||[]).map(x=>({id:x.id,text:x.text,createdAt:x.createdAt,agent:true,imageUrl:x.imageUrl})),
    ...(session?.outgoing||[]).map(x=>({...x,agent:false,imageUrl:undefined as string|undefined})),
  ].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt));
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[step,paymentScreen,paymentPanel]);
  useEffect(()=>{if(paymentScreen!=='payment')setPaymentPanel('methods');},[paymentScreen]);
  return <section className={'b3-ci-buyflow'+(step==='payment'?' b3-ci-buyflow--focused':'')} aria-label="Compra dentro de Carta">
    <header className="b3-ci-buyflow-head">
      <button type="button" aria-label="Volver" onClick={back}><ArrowLeft size={22}/></button>
      <div><small>POLLOS B3 · TU PEDIDO</small><h1>{step==='payment'?paymentTitle[paymentScreen]:labels[step]}</h1></div>
      <button type="button" aria-label="Cerrar y regresar a Carta" onClick={onClose}><X size={21}/></button>
    </header>
    <div className="b3-ci-buyflow-progress" aria-label={'Paso '+(index+1)+' de 4'}>
      {steps.map((s,i)=><span key={s} className={i<=index?'active':''}/>)}
    </div>
    <p className="b3-ci-step-caption" aria-live="polite">Paso {index+1} de 4 · {labels[step]}</p>
    <div className="b3-ci-buyflow-main">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={step} initial={reduced?false:{opacity:0,x:14}} animate={{opacity:1,x:0}}
          exit={reduced?undefined:{opacity:0,x:-10}} transition={{duration:reduced?0:.18}}>
          {step==='cart'&&<>
            <p className="b3-ci-buyflow-note">{count?'Revisa los productos antes de continuar.':'Todavía no agregaste productos.'}</p>
            {cart.map(item=>{
              const photo=data?.products.find(p=>p.id===item.productId)?.imageUrl;
              return <article className="b3-ci-buyflow-item" key={item.key}>
                <div className="b3-ci-buyflow-thumb">{photo?<img src={photo} alt="" loading="lazy"/>:<span>B3</span>}</div>
                <div className="b3-ci-buyflow-item-text"><h2>{item.name}</h2><p>{item.variant}</p>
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
            {!!cart.length&&!pending&&<button className="b3-ci-buyflow-clear" onClick={()=>cart.forEach(item=>setQty(item.key,0))}>Vaciar pedido</button>}
          </>}
          {step==='delivery'&&<>
            <p className="b3-ci-buyflow-note">Elige dónde y cuándo recibir tu pedido. La disponibilidad y tarifa se comprueban con Pollos B3.</p>
            <div className="b3-ci-buyflow-modes" role="group" aria-label="Modalidad">
              <button type="button" className={mode==='delivery'?'selected':''} aria-pressed={mode==='delivery'} onClick={()=>setMode('delivery')}>
                <Truck size={24}/><b>Delivery</b><small>A tu dirección</small></button>
              <button type="button" className={mode==='pickup'?'selected':''} aria-pressed={mode==='pickup'} onClick={()=>setMode('pickup')}>
                <Store size={24}/><b>Recojo</b><small>En el local</small></button>
            </div>
            <div className="b3-ci-buyflow-fields">
              <label>¿Cuándo lo necesitas?
                <select value={schedule} onChange={e=>setSchedule(e.target.value as 'now'|'later')}>
                  <option value="now">Lo antes posible</option>
                  <option value="later">Programar fecha y hora</option>
                </select>
              </label>
              {schedule==='later'&&<>
                <label>Fecha<input type="date" value={date} onChange={e=>setDate(e.target.value)} required/></label>
                <label>Hora<input type="time" value={time} onChange={e=>setTime(e.target.value)} required/></label>
              </>}
            </div>
            {mode==='delivery'?<div className="b3-ci-buyflow-fields">
              <label>Dirección<input autoComplete="street-address" value={address}
                onChange={e=>{setAddress(e.target.value);setCoords(null);}} placeholder="Calle y número"/></label>
              <label>Distrito<input autoComplete="address-level2" value={district}
                onChange={e=>setDistrict(e.target.value)} placeholder="Distrito"/></label>
              <button type="button" className="b3-ci-buyflow-clear" onClick={locate} disabled={locating}>
                {locating?'Consultando ubicación…':coords?'✓ Ubicación confirmada · Cambiar':'Usar GPS en el punto de entrega'}
              </button>
              <label>Referencia (opcional)<input value={reference} onChange={e=>setReference(e.target.value)} placeholder="Piso, puerta o referencia"/></label>
              <p>Las coordenadas son necesarias para calcular la cobertura de delivery.</p>
            </div>:<div className="b3-ci-buyflow-fields">
              <label>Local de recojo<select value={storeId} onChange={e=>setStoreId(e.target.value)}>
                <option value="">Selecciona un local</option>
                {stores.map(s=><option key={s.id} value={s.id}>{s.name} — {s.address}</option>)}
              </select></label>
              {!stores.length&&<p>No hay sedes disponibles para recojo.</p>}
            </div>}
          </>}
          {step==='contact'&&<>
            <p className="b3-ci-buyflow-note">Continúa como invitado. Solo solicitamos los datos necesarios para atender tu pedido; no creamos una cuenta.</p>
            <div className="b3-ci-buyflow-fields">
              <label>Nombre y apellido<input autoComplete="name" value={person.name}
                onChange={e=>setPerson(v=>({...v,name:e.target.value}))} placeholder="Nombre completo"/></label>
              <label>Celular<input inputMode="tel" autoComplete="tel" value={person.phone}
                onChange={e=>setPerson(v=>({...v,phone:e.target.value}))} placeholder="9 dígitos o código internacional"/></label>
              <label>Correo (opcional)<input type="email" autoComplete="email" value={person.email}
                onChange={e=>setPerson(v=>({...v,email:e.target.value}))} placeholder="correo@ejemplo.com"/></label>
              <label>Observaciones (opcional)<textarea rows={3} value={person.note}
                onChange={e=>setPerson(v=>({...v,note:e.target.value}))} placeholder="Indicaciones de tu pedido"/></label>
              <small>Los datos de contacto no se guardan de forma permanente en el navegador.</small>
            </div>
          </>}
          {step==='payment'&&<>
            <p className="b3-ci-buyflow-note">Revisa el total. Pollos B3 confirmará la solicitud y, después, el pago.</p>
            <div className="b3-ci-buyflow-summary"><h2>Tu selección</h2>
              {(session?session.items.map(x=>({key:x.productId,qty:x.quantity,name:x.name,line:x.line/100,
                  imageUrl:x.imageUrl||data?.products.find(p=>p.id===x.productId)?.imageUrl})):
                cart.map(x=>({key:x.key,qty:x.qty,name:x.name,line:x.qty*x.unit,
                  imageUrl:data?.products.find(p=>p.id===x.productId)?.imageUrl}))).map(x=>
                  <div key={x.key} className="b3-ci-buyflow-summary-product">
                    {x.imageUrl?<img src={x.imageUrl} alt={x.name} loading="lazy"/>:
                      <span className="b3-ci-buyflow-product-placeholder" aria-hidden="true">B3</span>}
                    <span>{x.qty} × {x.name}</span><b>{soles(x.line)}</b>
                  </div>)}
              <div><span>Modalidad</span><b>{(session?.mode||mode)==='delivery'?'Delivery':'Recojo'}</b></div>
              <div><span>Local</span><b>{session?.storeId||activeQuote?.storeName||store?.name||'Pendiente'}</b></div>
              {(schedule==='later'||session?.kind==='reservation')&&
                <div><span>Fecha programada</span><b>{session?.date||date} {session?.time||time}</b></div>}
              <div><span>Reparto</span><b>{session||activeQuote?
                soles(session?.deliveryFeePen??activeQuote?.deliveryFeePen??0):'Por validar'}</b></div>
              <div><span>Total</span><b>{session?
                soles(session.subtotal+session.deliveryFeePen):
                activeQuote?soles(total+activeQuote.deliveryFeePen):'Por confirmar'}</b></div>
            </div>
            {!session&&<>
              {validationIssues.length>0&&<div className="b3-ci-buyflow-checklist" role="status">
                <strong>Para continuar, completa lo siguiente:</strong>
                <ul>{validationIssues.map(issue=><li key={issue}>{issue}</li>)}</ul>
                <button type="button" onClick={()=>setStep(
                  validationIssues.some(x=>/dirección|distrito|GPS|sede|fecha|hora/i.test(x))?'delivery':
                  validationIssues.some(x=>/nombre|apellido|teléfono|correo/i.test(x))?'contact':'cart'
                )}>Corregir datos <ArrowRight size={16}/></button>
              </div>}
              {activeQuote?<p className="b3-ci-buyflow-note" role="status">✓ Cobertura y precios verificados. Continúa desde el botón inferior para solicitar la aprobación.</p>:
                <p className="b3-ci-buyflow-note">El botón inferior validará cobertura, horario y métodos de pago cuando completes los datos.</p>}
              {submitPhase&&busy&&<p role="status" className="b3-ci-buyflow-note">{submitPhase}</p>}
              {!enabled&&<p className="b3-ci-buyflow-note">El envío de pedidos desde esta web aún no está activado en su configuración.</p>}
            </>}
            {session&&<div className="b3-ci-buyflow-warning" role="status">
              <ShieldCheck size={23}/><div>
                <b>{stableStatus[session.stage]}</b>
                <div className="b3-ci-approval-timeline" aria-label="Avance del pedido">
                  {(['Solicitud enviada','Respuesta del local','Verificación del pago','Pedido confirmado'] as const)
                    .map((label,i)=>{
                      const stageIndex=['PREPARED','CREATING','FORM_UNCERTAIN'].includes(session.stage)?0:
                        session.stage==='WAITING_APPROVAL'?1:
                        ['APPROVED','PAYMENT_PENDING','PAYMENT_UNCERTAIN','AWAITING_VERIFICATION'].includes(session.stage)?2:
                        session.stage==='CONFIRMED'?3:1;
                      return <div key={label} className={i<stageIndex?'done':i===stageIndex?'current':''}>
                        <span aria-hidden="true">{i<stageIndex?'✓':i+1}</span><small>{label}</small>
                      </div>;
                    })}
                </div>
                <p>{session.kind==='reservation'?'Reserva '+(session.reservationId||'en registro'):
                  'Solicitud '+(session.interactionId||'en registro')}</p>
                {approvalRemaining!==null&&<p>Tiempo de aceptación: {Math.floor(approvalRemaining/60)}:{String(approvalRemaining%60).padStart(2,'0')}</p>}
                {paymentRemaining!==null&&['PAYMENT_PENDING','AWAITING_VERIFICATION'].includes(session.stage)&&
                  <p>Plazo de pago: {Math.floor(paymentRemaining/60)}:{String(paymentRemaining%60).padStart(2,'0')}</p>}
                {pending&&<button type="button" className="b3-ci-buyflow-clear" disabled={busy}
                  onClick={cancel}>Cancelar solicitud</button>}
                {['PREPARED','CREATING','FORM_UNCERTAIN'].includes(session.stage)&&<button type="button" className="b3-ci-buyflow-clear" disabled={busy}
                  onClick={()=>run(async()=>displaySession(session.kind==='reservation'?
                    await submitWebReservation(session):await submitImmediateWebOrder(session)))}>Reintentar creación con el mismo identificador</button>}
                {session.stage==='APPROVED'&&session.kind==='immediate'&&
                  <button type="button" className="b3-ci-buyflow-clear" disabled={busy} onClick={beginPayment}>Continuar al pago</button>}
              </div>
            </div>}
            {session&&['APPROVED','PAYMENT_PENDING'].includes(session.stage)&&
              (session.kind==='reservation'||session.stage==='PAYMENT_PENDING')&&<>
                <h2 className="b3-ci-buyflow-method-title">Métodos de pago habilitados</h2>
                <div className="b3-ci-buyflow-methods">
                  {methods.map(m=><button key={m} type="button" disabled={m==='card'||busy}
                    className={method===m?'selected':''} aria-pressed={method===m}
                    onClick={()=>setMethod(m)}>
                    {paymentArtworkFor(m)?<img className="b3-ci-payment-method-image"
                      src={paymentArtworkFor(m)!} alt="" loading="lazy"/>:<CreditCard size={18}/>}
                    {methodLabel[m]}{method===m&&<Check size={17}/>}</button>)}
                </div>
                {method==='card'&&<p className="b3-ci-buyflow-note">La pasarela de tarjeta todavía no está disponible para este checkout.</p>}
                {method==='cash'&&session.kind==='immediate'&&
                  <div className="b3-ci-buyflow-fields"><label>¿Con cuánto efectivo pagarás?
                    <input inputMode="decimal" value={cashAmount} onChange={e=>setCashAmount(e.target.value)}
                      placeholder="Ej. 100.00"/></label></div>}
                {method&&['yape','plin'].includes(method)&&
                  <div className="b3-ci-buyflow-fields">
                    {paymentImage?<div>
                      <img src={paymentImage} alt={'Datos de pago oficiales de '+methodLabel[method]}
                        style={{display:'block',width:'100%',maxWidth:300,margin:'12px auto',objectFit:'contain'}}/>
                      <p>Comprueba que el destinatario corresponde a Pollos B3 antes de pagar.</p>
                    </div>:<p role="alert">
                      La sede no ha publicado una imagen oficial de este medio. No efectúes un pago ni envíes un comprobante.
                    </p>}
                  </div>}
                {method&&['yape','plin'].includes(method)&&session.kind==='immediate'&&
                  <div className="b3-ci-buyflow-fields"><label>Comprobante de pago (JPG, PNG o WebP)
                    <input type="file" accept="image/jpeg,image/png,image/webp"
                      onChange={e=>setReceipt(e.target.files?.[0]||null)}/></label>
                    {receiptPreview&&<img src={receiptPreview} alt="Vista previa del comprobante seleccionado"
                      style={{display:'block',width:'100%',maxWidth:280,maxHeight:260,objectFit:'contain',margin:'8px auto',borderRadius:12}}/>}
                    <small>Solo adjunta el comprobante de un pago realizado a los datos oficiales mostrados por el negocio. Esta web no genera cobros.</small>
                  </div>}
                {method&&method!=='card'&&<button type="button" className="b3-ci-buyflow-clear"
                  disabled={busy||(['yape','plin'].includes(method)&&!paymentImage)} onClick={pay}>
                  {session.kind==='reservation'?'Registrar método de pago de reserva':'Enviar formulario de pago para validación'}
                </button>}
              </>}
            {session?.stage==='AWAITING_VERIFICATION'&&
              <p role="status" className="b3-ci-buyflow-note">{session.kind==='reservation'?'Método de pago registrado. La reserva continúa pendiente de verificación; esto no acredita un cobro.':'El formulario de pago se envió para verificación. Aún no está confirmado por el agente.'}</p>}
            {session?.stage==='CONFIRMED'&&<>
              <p role="status" className="b3-ci-buyflow-note">Tu pedido fue confirmado. Puedes consultar su seguimiento desde Mis pedidos.</p>
              <B3CustomerActions/>
            </>}
            {session&&['CONFIRMED','CANCELLED','EXPIRED','REJECTED'].includes(session.stage)&&
              <button type="button" className="b3-ci-buyflow-clear" onClick={newOrder}>Preparar otro pedido</button>}
            {session?.stage==='FORM_UNCERTAIN'&&
              <p role="alert" className="b3-ci-buyflow-note">La entrega del primer formulario no está confirmada. Puedes reintentar con la misma clave de solicitud, sin crear otra conversación.</p>}
            {session?.stage==='PAYMENT_UNCERTAIN'&&<>
              <p role="alert" className="b3-ci-buyflow-note">No se confirmó la recepción del segundo formulario. Verificaremos la misma solicitud sin volver a cargar el comprobante.</p>
              <button type="button" className="b3-ci-buyflow-action" disabled={busy}
                onClick={()=>run(async()=>{displaySession(await retryUncertainPaymentForm(session));})}>
                Reintentar el mismo formulario sin duplicar el pago
              </button>
            </>}
            {canChat&&<div className="b3-ci-buyflow-fields">
              <h2 className="b3-ci-buyflow-method-title">Conversación sobre tu pedido</h2>
              <div aria-live="polite" style={{maxHeight:270,overflowY:'auto',display:'grid',gap:8}}>
                {allMessages.map(m=><div key={m.id} style={{textAlign:m.agent?'left':'right',wordBreak:'break-word'}}>
                  <strong>{m.agent?'Agente B3':'Tú'}: </strong>{m.text}
                  {m.imageUrl&&<a href={m.imageUrl} target="_blank" rel="noopener noreferrer" className="b3-ci-buyflow-chat-media">
                    <img src={m.imageUrl} loading="lazy" alt="Imagen compartida por el agente de Pollos B3"/>
                    <span>Ampliar imagen</span>
                  </a>}
                </div>)}
              </div>
              <label>Mensaje<input value={message} maxLength={8000} onChange={e=>setMessage(e.target.value)}
                placeholder="Escribe al agente"/></label>
              <button type="button" className="b3-ci-buyflow-clear" disabled={busy||!message.trim()} onClick={chat}>Enviar mensaje</button>
            </div>}
            {notice&&<p role="status" className="b3-ci-buyflow-note">{notice}</p>}
            {error&&<div role="alert" className="b3-ci-buyflow-error"><strong>No se pudo continuar</strong><p>{error}</p></div>}
            {demoInCart&&<p className="b3-ci-buyflow-note">Los productos de demostración no se pueden pedir ni pagar.</p>}
            <p className="b3-ci-buyflow-note">El pedido se confirma únicamente después de la validación comercial del agente.</p>
          </>}
        </motion.div>
      </AnimatePresence>
    </div>
    <footer className="b3-ci-buyflow-footer">
      <div><span>Subtotal</span><strong>{soles(session?.subtotal??total)}</strong></div>
      {demoInCart&&<small>Los productos del carrito son demostrativos.</small>}
      {step==='payment'&&error&&<div className="b3-ci-buyflow-error" role="alert"><strong>No se pudo continuar</strong><p>{error}</p></div>}
      {step==='payment'&&busy&&submitPhase&&<small role="status">{submitPhase}</small>}
      {step==='payment'?
        session?.stage==='CONFIRMED'?<button type="button" disabled><ShieldCheck size={18}/> Pedido confirmado</button>:
        session?<button type="button" disabled><ShieldCheck size={18}/>{stableStatus[session.stage]}</button>:
        activeQuote&&enabled&&!demoInCart?
          <button type="button" disabled={busy} onClick={submit}>{busy?'Enviando solicitud…':'Solicitar aprobación del pedido'} <ArrowRight size={18}/></button>:
          <button type="button" disabled={busy||!readyToValidate} onClick={validate}>
            {busy?'Validando…':readyToValidate?'Validar mi pedido':'Completa los datos del pedido'} <ArrowRight size={18}/>
          </button>:

        <button type="button" disabled={!valid||!!pending} onClick={next}>
          {step==='cart'?'Continuar compra':step==='delivery'?'Continuar con mis datos':'Revisar y pagar'}
          <ArrowRight size={18}/>
        </button>}
      <small>Precios y disponibilidad sujetos a confirmación de Pollos B3.</small>
    </footer>
  </section>;
}
