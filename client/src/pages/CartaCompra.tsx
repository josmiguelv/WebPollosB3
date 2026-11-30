import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, LoaderCircle, LocateFixed, Minus, Plus, ShieldCheck, ShoppingBag, Store, Truck, X } from 'lucide-react';
import { soles } from '@/lib/storefront/catalog';
import type { B3Catalog } from '@/lib/storefront/catalog';
import type { CartItem, Delivery } from './Home';
import { getB3MobileApiBase } from '@/lib/storefront/api-base';
import {
  canCheckout, cancelGuestOrder, checkFirstDecision, checkPaymentDecision, clearForNextOrder,
  clearClosedOrder, resumeGuestCreation, readGuestOrders,
  newGuestOrder, normalizedPhone, orderCode, paymentForm, readActiveOrder, sendPaymentForm,
  uploadReceipt, validateGuestPerson, webOrderEnabled,
  type B3GuestOrder, type GuestDestination, type GuestPerson,
} from '@/lib/storefront/web-guest-order';
import './carta-compra.css';

type Step = 'cart' | 'delivery' | 'contact' | 'payment';
const steps:Step[]=['cart','delivery','contact','payment'];
type Props = {cart:CartItem[];total:number;data:B3Catalog|null;delivery:Delivery;demo:boolean;
  setQty:(key:string,qty:number)=>void;setDelivery:(delivery:Delivery)=>void;onClose:()=>void};
const labels:Record<Step,string>={cart:'Mi pedido',delivery:'Entrega o recojo',contact:'Tus datos',payment:'Resumen y pago'};
const enabled=webOrderEnabled();
const supportedMethod=(name:string)=>({yape:'Yape',plin:'Plin',cash:'Pago al recibir'} as Record<string,string>)[name]||name;
const positive=(s:string)=>Number(s.replace(',','.'));
function paymentImage(raw:string|undefined|null):string|undefined{
  if(!raw||!/^\/api\/v1\/mobile\/images\/[0-9a-z_-]+$/i.test(raw))return;
  return import.meta.env.DEV?raw.replace('/api/v1/mobile/images/','/b3-mobile-images/'):
    getB3MobileApiBase()+raw.slice('/api/v1/mobile'.length);
}
/** Solo descontar del carrito las unidades del pedido confirmado; la persona
 * puede haber elegido otros artículos mientras la sede validaba su compra.
 */
export function purchasedCartRemaining(
  current:CartItem[], purchased:B3GuestOrder['cart'],
):Map<string,number>{
  const outstanding=new Map(purchased.map(item=>[item.id,item.qty]));
  const remaining=new Map<string,number>();
  for(const item of current){
    const take=Math.min(item.qty,outstanding.get(item.productId)??0);
    remaining.set(item.key,item.qty-take);
    outstanding.set(item.productId,(outstanding.get(item.productId)??0)-take);
  }
  return remaining;
}
function parseCoordinates(value:string):{latitude:number;longitude:number}|undefined{
  const match=value.trim().match(/^(-?\d{1,2}\.\d{3,}),\s*(-?\d{1,3}\.\d{3,})$/);
  if(!match)return;
  const latitude=Number(match[1]),longitude=Number(match[2]);
  if(latitude < -90||latitude>90||longitude < -180||longitude>180)return;
  return {latitude,longitude};
}
export function CartaCompra({cart,total,data,delivery,demo,setQty,setDelivery,onClose}:Props){
  const initial=useMemo(()=>enabled?readActiveOrder():null,[]);
  const [step,setStep]=useState<Step>(initial?'payment':'cart');
  const [mode,setMode]=useState<'delivery'|'pickup'>(delivery.mode);
  const [address,setAddress]=useState(delivery.address);
  const [district,setDistrict]=useState('');
  const [reference,setReference]=useState('');
  const [storeId,setStoreId]=useState(delivery.storeId);
  const [coordinates,setCoordinates]=useState<{latitude:number;longitude:number}|undefined>(undefined);
  const [coordinatesInput,setCoordinatesInput]=useState('');
  const [gpsBusy,setGpsBusy]=useState(false);
  const [person,setPerson]=useState<GuestPerson>({firstName:'',lastName:'',phone:'',email:'',note:''});
  const [payment,setPayment]=useState('');
  const [cashAmount,setCashAmount]=useState('');
  const [receipt,setReceipt]=useState<File|null>(null);
  const [order,setOrder]=useState<B3GuestOrder|null>(initial);
  const [working,setWorking]=useState(false);
  const [warning,setWarning]=useState('');
  const [info,setInfo]=useState('');
  const [clock,setClock]=useState(Date.now());
  const reduced=useReducedMotion();
  const busy=useRef(false);
  const count=cart.reduce((sum,item)=>sum+item.qty,0);
  const index=steps.indexOf(step);
  const stores=(data?.stores||[]).filter(s=>s.available!==false&&s.open!==false&&(mode==='pickup'?s.pickupEnabled!==false:s.deliveryEnabled!==false));
  const store=stores.find(s=>s.id===storeId);
  const activeStage=order?.stage||'';
  const blocked=!!order&&!['CONFIRMED','CANCELLED','REJECTED'].includes(activeStage);
  const availablePaymentMethods=order?.quote.paymentMethods||[];
  const paymentTotal=(order?.cart.reduce((n,i)=>n+i.price*i.qty,0)||0)+(order?.quote.deliveryFeePen||0);
  const validDestination=mode==='pickup'?!!store:
    address.trim().length>=6&&district.trim().length>=2&&(!enabled||!!coordinates);
  const validContact=(()=>{try{validateGuestPerson(person);return true;}catch{return false;}})();
  const published=!!data&&canCheckout(data,cart);
  const valid=step==='cart'?count>0:step==='delivery'?validDestination:step==='contact'?validContact:false;
  const getCoordinates=()=>{
    if(!navigator.geolocation){setWarning('El navegador no tiene acceso a ubicación. Puedes escribir las coordenadas del destino.');return;}
    setGpsBusy(true);setWarning('');
    navigator.geolocation.getCurrentPosition(pos=>{
      const coords={latitude:pos.coords.latitude,longitude:pos.coords.longitude};
      setCoordinates(coords);setCoordinatesInput(coords.latitude.toFixed(6)+', '+coords.longitude.toFixed(6));
      setGpsBusy(false);
    },()=>{
      setGpsBusy(false);setWarning('No se pudo obtener la ubicación. Activa el permiso o introduce las coordenadas del destino.');
    },{enableHighAccuracy:true,timeout:12000,maximumAge:30000});
  };
  const destination=():GuestDestination=>({mode,storeId,address:address.trim(),district:district.trim(),
    reference:reference.trim(),...(coordinates?{coordinates}:{})});
  const start=async()=>{
    if(busy.current||!data||!validContact||!published||!validDestination)return;
    busy.current=true;setWorking(true);setWarning('');setInfo('Consultando tarifa y disponibilidad…');
    try{
      const fresh=await newGuestOrder(data,cart,destination(),person);
      setOrder({...fresh});setStep('payment');setInfo('Solicitud enviada. Estamos esperando la respuesta del asesor.');
    }catch(err){
      setOrder(readActiveOrder());
      setWarning(err instanceof Error?err.message:'No fue posible iniciar el pedido.');
      if(readActiveOrder())setStep('payment');
      setInfo('');
    }finally{busy.current=false;setWorking(false);}
  };
  const next=()=>{
    if(!valid||index>=3||working)return;
    if(step==='delivery')setDelivery({mode,address:mode==='delivery'?[address.trim(),district.trim(),reference.trim()].filter(Boolean).join(' · '):'',storeId:mode==='pickup'?storeId:''});
    if(step==='contact'&&enabled){void start();return;}
    setStep(steps[index+1]);
  };
  const back=()=>{
    if(blocked){setInfo('Tu solicitud está en curso. Puedes continuar esperando o cancelarla de forma confirmada.');return;}
    if(index===0)onClose();else setStep(steps[index-1]);
  };
  const recover=async()=>{
    if(!order||order.stage!=='CREATING'||busy.current)return;
    busy.current=true;setWorking(true);setWarning('');setInfo('Recuperando la solicitud con su misma clave segura…');
    try{
      const result=await resumeGuestCreation(order);
      setOrder({...result});setInfo('Solicitud recuperada. Esperando aceptación de la sede.');
    }catch(err){
      setOrder(readActiveOrder());
      setWarning(err instanceof Error?err.message:'No se pudo recuperar la solicitud.');
      setInfo('');
    }finally{busy.current=false;setWorking(false);}
  };
  const cancel=async()=>{
    if(!order||busy.current)return;
    if(order.stage==='CREATING'){
      setWarning('Recupera primero la solicitud inicial; no podemos asegurar si el servidor la creó.');
      return;
    }
    if(!window.confirm('¿Deseas cancelar esta solicitud de Pollos B3?'))return;
    busy.current=true;setWorking(true);setWarning('');
    try{
      const result=await cancelGuestOrder(order);setOrder({...result});setInfo('La solicitud fue cancelada.');
      // Do not clear the cart; customer may correct and try again.
    }catch(err){setWarning(err instanceof Error?err.message:'No se pudo confirmar la cancelación.');}
    finally{busy.current=false;setWorking(false);}
  };
  const confirm=async()=>{
    if(!order||order.stage!=='PAYMENT_SELECTION'||!payment||busy.current)return;
    busy.current=true;setWorking(true);setWarning('');setInfo('Enviando confirmación de pago…');
    try{
      if(payment==='cash'){
        paymentForm(order,payment,positive(cashAmount||String(paymentTotal)));
      }else{
        if(!receipt)throw Error('Selecciona una imagen de comprobante antes de continuar.');
        await uploadReceipt(order,receipt);
      }
      const result=await sendPaymentForm(order,payment,positive(cashAmount||String(paymentTotal)));
      setOrder({...result});setInfo('Formulario recibido por la sede. Esperando la segunda respuesta.');
    }catch(err){
      setWarning(err instanceof Error?err.message:'El formulario no pudo ser confirmado.');
      setOrder(readActiveOrder());
    }finally{busy.current=false;setWorking(false);}
  };
  const newOrder=()=>{
    if(!order||order.stage!=='CONFIRMED')return;
    clearForNextOrder(order);setOrder(null);setInfo('');
    // A pending/new basket is independent from the order just confirmed.
    onClose();
  };
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[step]);
  useEffect(()=>{
    if(!order||!['FIRST_WAITING','PAYMENT_WAITING'].includes(order.stage))return;
    const id=window.setInterval(()=>setClock(Date.now()),1000);
    return()=>window.clearInterval(id);
  },[order?.stage,order?.interactionId]);
  const deadline=order?.stage==='FIRST_WAITING'?order.firstExpiresAt:
    order?.stage==='PAYMENT_WAITING'?order.paymentExpiresAt:undefined;
  const remaining=deadline?Math.max(0,Date.parse(deadline)-clock):null;
  const countdown=remaining===null?null:
    String(Math.floor(remaining/60000)).padStart(2,'0')+':'+
    String(Math.floor((remaining%60000)/1000)).padStart(2,'0');
  useEffect(()=>{
    if(!enabled||!order||!['FIRST_WAITING','PAYMENT_WAITING'].includes(order.stage))return;
    let disposed=false,timer:ReturnType<typeof setTimeout>|undefined;
    const poll=async()=>{
      let interval=4500;
      try{
        const result=order.stage==='FIRST_WAITING'?await checkFirstDecision(order):await checkPaymentDecision(order);
        if(disposed)return;
        setOrder({...result});
        if(result.stage==='PAYMENT_SELECTION')setInfo('¡La sede aceptó tu pedido! Elige cómo deseas pagar.');
        else if(result.stage==='CONFIRMED') {
          setInfo('¡Pedido confirmado por la sede!');
          const remaining=purchasedCartRemaining(cart,result.cart);
          cart.forEach(item=>{
            const next=remaining.get(item.key);
            if(next!==undefined&&next!==item.qty)setQty(item.key,next);
          });
        } else if(result.stage==='REJECTED')setWarning('La sede rechazó o cerró la solicitud. No se efectuó ningún pago desde esta web.');
        if(['FIRST_WAITING','PAYMENT_WAITING'].includes(result.stage))timer=setTimeout(poll,interval);
      }catch(err){
        if(disposed)return;
        const error=err as Error&{httpStatus?:number};
        if(error.httpStatus===429)interval=65000;
        setWarning('No pudimos actualizar la respuesta. Tu solicitud sigue registrada; no la reenviaremos.');
        timer=setTimeout(poll,interval);
      }
    };
    timer=setTimeout(poll,1000);
    return()=>{disposed=true;if(timer)clearTimeout(timer);};
  },[order?.interactionId,order?.stage]);
  const payOptions=order?.quote.paymentOptions||[];
  return <section className="b3-ci-buyflow" aria-label="Compra dentro de Carta">
    <header className="b3-ci-buyflow-head">
      <button type="button" aria-label="Volver" onClick={back}><ArrowLeft size={22}/></button>
      <div><small>POLLOS B3 · TU PEDIDO</small><h1>{labels[step]}</h1></div>
      <button type="button" aria-label="Cerrar y regresar a Carta" onClick={onClose}><X size={21}/></button>
    </header>
    <div className="b3-ci-buyflow-progress" aria-label={'Paso '+(index+1)+' de 4'}>{steps.map((s,i)=><span key={s} className={i<=index?'active':''}/>)}</div>
    <div className="b3-ci-buyflow-main">
      <AnimatePresence mode="wait" initial={false}><motion.div key={step} initial={reduced?false:{opacity:0,x:14}} animate={{opacity:1,x:0}} exit={reduced?undefined:{opacity:0,x:-10}} transition={{duration:reduced?0:.18}}>
      {step==='cart'&&<>
        <p className="b3-ci-buyflow-note">{count?'Revisa tu pedido antes de continuar.':'Todavía no has elegido productos de la carta.'}</p>
        {cart.map(item=>{
          const photo=data?.products.find(p=>p.id===item.productId)?.imageUrl;
          return <article className="b3-ci-buyflow-item" key={item.key}>
            <div className="b3-ci-buyflow-thumb">{photo?<img src={photo} alt="" loading="lazy"/>:<span>B3</span>}</div>
            <div className="b3-ci-buyflow-item-text"><h2>{item.name}</h2><p>{item.variant}</p>{item.extras.length>0&&<small>{item.extras.join(' · ')}</small>}<strong>{soles(item.qty*item.unit)}</strong></div>
            <div className="b3-ci-buyflow-quantity"><button type="button" aria-label={'Quitar '+item.name} onClick={()=>setQty(item.key,item.qty-1)}><Minus size={15}/></button><b>{item.qty}</b><button type="button" aria-label={'Sumar '+item.name} onClick={()=>setQty(item.key,item.qty+1)}><Plus size={15}/></button></div>
          </article>;
        })}
        {enabled&&readGuestOrders().length>0&&<div className="b3-ci-buyflow-summary">
          <h2>Pedidos confirmados en esta pestaña</h2>
          {readGuestOrders().map(previous=><div key={previous.interactionId}>
            <span>{previous.code} · {previous.storeName} · {previous.mode==='pickup'?'Recojo':'Delivery'}</span>
            <b>{soles(previous.total)}</b>
          </div>)}
          <small>Últimas confirmaciones guardadas en esta pestaña. El estado de preparación debe consultarse con la sede; no es seguimiento en tiempo real.</small>
        </div>}
        {!cart.length&&<div className="b3-ci-buyflow-empty"><ShoppingBag size={42}/><p>Descubre tu próximo antojo.</p><button onClick={onClose}>Volver a la carta <ArrowRight size={16}/></button></div>}
        {!!cart.length&&<button className="b3-ci-buyflow-clear" onClick={()=>cart.forEach(item=>setQty(item.key,0))}>Vaciar pedido</button>}
        {enabled&&!published&&!!cart.length&&<p className="b3-ci-buyflow-note" role="alert">Este carrito contiene productos o precios de demostración. Solo pueden enviarse artículos vigentes del Integrador.</p>}
      </>}
      {step==='delivery'&&<>
        <p className="b3-ci-buyflow-note">Elige cómo recibir tu pedido. La sede, cobertura y tarifa serán validadas por el Integrador antes de solicitar una aceptación.</p>
        <div className="b3-ci-buyflow-modes" role="group" aria-label="Modalidad">
          <button type="button" className={mode==='delivery'?'selected':''} aria-pressed={mode==='delivery'} onClick={()=>setMode('delivery')}><Truck size={24}/><b>Delivery</b><small>A tu dirección</small></button>
          <button type="button" className={mode==='pickup'?'selected':''} aria-pressed={mode==='pickup'} onClick={()=>setMode('pickup')}><Store size={24}/><b>Recojo</b><small>En el local</small></button>
        </div>
        {mode==='delivery'?<div className="b3-ci-buyflow-fields">
          <label>Dirección de entrega<input autoComplete="street-address" maxLength={180} value={address} onChange={e=>setAddress(e.target.value)} placeholder="Calle, avenida y número"/></label>
          <label>Distrito<input autoComplete="address-level2" maxLength={80} value={district} onChange={e=>setDistrict(e.target.value)} placeholder="Santa Anita"/></label>
          <label>Referencia (opcional)<input maxLength={180} value={reference} onChange={e=>setReference(e.target.value)} placeholder="Piso, casa o indicación"/></label>
          <div className="b3-ci-geo-card">
            <strong><LocateFixed size={17}/> Ubicación exacta de entrega</strong>
            <p>El reparto se cotiza usando coordenadas. Si pides para otra persona, usa la ubicación de <b>su dirección</b>, no la tuya.</p>
            <button type="button" onClick={getCoordinates} disabled={gpsBusy}><LocateFixed size={17}/>{gpsBusy?'Obteniendo ubicación…':'Usar ubicación actual del destino'}</button>
            <label>O introduce las coordenadas del punto en un mapa
              <input inputMode="text" value={coordinatesInput} onChange={e=>{
                setCoordinatesInput(e.target.value);
                setCoordinates(parseCoordinates(e.target.value));
              }} placeholder="-12.054796, -76.981887"/>
            </label>
            {coordinates&&<small className="b3-ci-geo-ready"><Check size={16}/> Punto de entrega seleccionado</small>}
            <small>Debes confirmar que las coordenadas coinciden con la dirección indicada; la tarifa no se calcula con una calle sin ubicación.</small>
          </div>
        </div>:<div className="b3-ci-buyflow-fields">
          <label>Local de recojo<select value={storeId} onChange={e=>setStoreId(e.target.value)}><option value="">Selecciona un local</option>{stores.map(s=><option key={s.id} value={s.id}>{s.name} — {s.address}</option>)}</select></label>
          {!stores.length&&<p>No hay locales de recojo habilitados en la configuración actual.</p>}
        </div>}
      </>}
      {step==='contact'&&<>
        <p className="b3-ci-buyflow-note">Puedes pedir sin crear una cuenta. Tus datos se utilizarán para que el asesor pueda atender este pedido.</p>
        <div className="b3-ci-guest-choice">
          <div className="b3-ci-guest-selected"><CheckCircle2 size={19}/><div><b>Continuar como invitado</b><small>Sin contraseña y sin registro obligatorio</small></div></div>
          <div className="b3-ci-guest-soon"><ShieldCheck size={18}/><span>Inicio de sesión con Google: requiere configurar y certificar Firebase para la web. No se simulará el acceso.</span></div>
        </div>
        <div className="b3-ci-buyflow-fields">
          <label>Nombres<input autoComplete="given-name" maxLength={60} value={person.firstName} onChange={e=>setPerson(v=>({...v,firstName:e.target.value}))} placeholder="Tus nombres"/></label>
          <label>Apellidos<input autoComplete="family-name" maxLength={60} value={person.lastName} onChange={e=>setPerson(v=>({...v,lastName:e.target.value}))} placeholder="Tus apellidos"/></label>
          <label>Celular con código de país<input autoComplete="tel" inputMode="tel" maxLength={22} value={person.phone} onBlur={()=>{try{setPerson(p=>({...p,phone:normalizedPhone(p.phone)}));}catch{}}} onChange={e=>setPerson(v=>({...v,phone:e.target.value}))} placeholder="+51 9XXXXXXXX"/></label>
          <label>Correo electrónico (opcional)<input type="email" autoComplete="email" maxLength={254} value={person.email} onChange={e=>setPerson(v=>({...v,email:e.target.value}))} placeholder="correo@ejemplo.com"/></label>
          <label>Observaciones (opcional)<textarea rows={3} maxLength={300} value={person.note} onChange={e=>setPerson(v=>({...v,note:e.target.value}))} placeholder="Indicaciones para tu pedido"/></label>
        </div>
      </>}
      {step==='payment'&&<>
        {!enabled?<div className="b3-ci-buyflow-warning"><ShieldCheck size={23}/><div><b>Compra web pendiente de certificación</b><p>Estamos preparando el flujo de pedidos. Aún no se enviará información, creará una interacción ni se realizará un pago real desde esta web.</p></div></div>:
          !order?<p className="b3-ci-buyflow-note">No existe una solicitud de compra activa. Regresa a tus datos para comenzar.</p>:
          <>
            <div className="b3-ci-buyflow-order-status" role="status">
              <small>POLLOS B3 · {orderCode(order)}</small>
              <strong>{order.stage==='FIRST_WAITING'?'Esperando aceptación del pedido':
                order.stage==='PAYMENT_SELECTION'?'Pedido aceptado por la sede':
                order.stage==='PAYMENT_WAITING'?'Validando pago con el asesor':
                order.stage==='CONFIRMED'?'¡Pedido confirmado!':
                order.stage==='REJECTED'?'Pedido no confirmado':
                order.stage==='CANCELLED'?'Solicitud cancelada':
                'Comprobando el estado de tu solicitud'}</strong>
              {['FIRST_WAITING','PAYMENT_WAITING'].includes(order.stage)&&<p><LoaderCircle size={17} className="b3-ci-loading"/> La sede debe responder expresamente. No se enviarán solicitudes duplicadas.</p>}
              {countdown!==null&&['FIRST_WAITING','PAYMENT_WAITING'].includes(order.stage)&&<p>
                Plazo configurado: <strong>{countdown}</strong>. Es una referencia local; el servidor y el asesor determinan la respuesta.
              </p>}
              {remaining===0&&<p role="status">El plazo mostrado terminó. Seguimos verificando el resultado antes de permitir otra solicitud.</p>}
              {order.stage==='CONFIRMED'&&<p>Tu pedido está confirmado por la sede. Puedes realizar otro pedido independiente.</p>}
              {order.stage.includes('UNCERTAIN')&&<p>La respuesta de la red fue incierta. No volveremos a enviar el formulario para evitar duplicados. Conserva este código y consulta con soporte.</p>}
            </div>
            <div className="b3-ci-buyflow-summary"><h2>Tu selección</h2>
              {order.cart.map(item=><div key={item.id}><span>{item.qty} × {item.name}</span><b>{soles(item.qty*item.price)}</b></div>)}
              <div><span>Modalidad</span><b>{order.destination.mode==='delivery'?'Delivery':'Recojo'}</b></div>
              <div><span>Sede</span><b>{order.quote.storeName}</b></div>
              <div><span>Destino</span><b>{order.destination.mode==='delivery'?order.destination.address+', '+order.destination.district:order.quote.storeName}</b></div>
              <div><span>Reparto</span><b>{soles(order.quote.deliveryFeePen)}</b></div>
              <div><strong>Total estimado</strong><strong>{soles(paymentTotal)}</strong></div>
              {order.quote.distanceSource==='STRAIGHT_LINE'&&<small>Delivery provisional calculado en línea recta; sujeto a confirmación de la sede.</small>}
            </div>
            {order.stage==='PAYMENT_SELECTION'&&<>
              <h2 className="b3-ci-buyflow-method-title">Método de pago disponible</h2>
              <div className="b3-ci-buyflow-methods">
                {availablePaymentMethods.map(m=><button key={m} type="button" aria-pressed={payment===m} className={payment===m?'selected':''} onClick={()=>{setPayment(m);setReceipt(null);setWarning('');}}>
                  <CreditCard size={18}/>{supportedMethod(m)}{payment===m&&<Check size={17}/>}
                </button>)}
              </div>
              {payment==='cash'&&<div className="b3-ci-buyflow-fields b3-ci-pay-extra">
                <label>¿Con cuánto pagarás?<input type="number" min={paymentTotal.toFixed(2)} step="0.01" value={cashAmount||String(paymentTotal.toFixed(2))} onChange={e=>setCashAmount(e.target.value)}/></label>
                <p>Pagarás en efectivo {order.destination.mode==='pickup'?'al retirar':'al recibir'}; no se realiza un cargo en esta web.</p>
              </div>}
              {['yape','plin'].includes(payment)&&<div className="b3-ci-buyflow-fields b3-ci-pay-extra">
                {paymentImage(payOptions.find(x=>x.method===payment)?.imageUrl)&&<div className="b3-ci-pay-qr">
                  <img src={paymentImage(payOptions.find(x=>x.method===payment)?.imageUrl)} alt={'QR de pago '+supportedMethod(payment)}/>
                  <p>Verifica el destinatario y el importe antes de transferir.</p>
                </div>}
                {!paymentImage(payOptions.find(x=>x.method===payment)?.imageUrl)&&<p role="alert">La sede no publicó un QR para este medio. No efectúes transferencias hasta confirmarlo.</p>}
                <label>Comprobante de pago (JPG, PNG o WebP, máximo 4 MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setReceipt(e.target.files?.[0]||null)}/>
                </label>
                {receipt&&<small>Archivo seleccionado: {receipt.name}</small>}
              </div>}
              <div className="b3-ci-buyflow-warning"><ShieldCheck size={21}/><div><b>La sede valida cada pago</b><p>Adjuntar el comprobante no equivale a aprobarlo. Espera la segunda aceptación antes de considerar confirmado el pedido.</p></div></div>
            </>}
            {order.stage==='CONFIRMED'&&<div className="b3-ci-buyflow-success"><CheckCircle2 size={25}/><span>Compra registrada localmente tras la respuesta verificada del asesor. Consulta el código para seguimiento.</span></div>}
            {order.stage==='CREATING'&&<button className="b3-ci-cancel-order" type="button" disabled={working} onClick={()=>void recover()}>Retomar creación segura del pedido</button>}
          {order.stage==='RECEIPT_UNCERTAIN'&&<p className="b3-ci-buyflow-warning" role="alert">El envío del comprobante tuvo un resultado incierto. No debe subirse nuevamente sin verificar si el Integrador lo recibió.</p>}
          {!['CONFIRMED','REJECTED','CANCELLED','CREATING'].includes(order.stage)&&<button className="b3-ci-cancel-order" type="button" disabled={working} onClick={()=>void cancel()}>Cancelar solicitud</button>}
            {['REJECTED','CANCELLED'].includes(order.stage)&&<button className="b3-ci-cancel-order" type="button" onClick={()=>{clearClosedOrder(order);setOrder(null);setStep('cart');setWarning('');}}>Volver a intentar con mi carrito</button>}
          </>}
      </>}
      </motion.div></AnimatePresence>
      {warning&&<p className="b3-ci-flow-error" role="alert">{warning}</p>}
      {info&&<p className="b3-ci-flow-info" role="status">{info}</p>}
    </div>
    <footer className="b3-ci-buyflow-footer">
      <div><span>{step==='payment'&&order?'Total estimado':'Subtotal estimado'}</span><strong>{soles(step==='payment'&&order?paymentTotal:total)}</strong></div>
      {demo&&<small>Los productos referenciales no pueden enviarse como compras reales.</small>}
      {step==='payment'?
        order?.stage==='CONFIRMED'?<button type="button" onClick={newOrder}>Realizar otro pedido <ArrowRight size={18}/></button>:
        order?.stage==='PAYMENT_SELECTION'?<button type="button" disabled={working||!payment||(payment!=='cash'&&!receipt)||(['yape','plin'].includes(payment)&&!paymentImage(payOptions.find(x=>x.method===payment)?.imageUrl))} onClick={()=>void confirm()}>
          {working?'Procesando…':'Enviar validación de pago'} <ShieldCheck size={18}/>
        </button>:
        <button disabled type="button">{working?'Procesando…':order?'En espera de confirmación':'Confirmar pedido'} <ShieldCheck size={18}/></button>
        :<button type="button" disabled={!valid||working||(enabled&&step==='cart'&&!published)} onClick={next}>
          {working?'Procesando…':step==='cart'?'Continuar compra':step==='delivery'?'Continuar con mis datos':enabled?'Solicitar confirmación':'Revisar y pagar'} <ArrowRight size={18}/></button>}
      <small>{enabled?'La sede confirma disponibilidad, importe y pago. No cierres una solicitud incierta para duplicarla.':'Pedidos web desactivados hasta validar el contrato y las pruebas autorizadas.'}</small>
    </footer>
  </section>;
}
