import type { B3WebSession, B3Method } from './web-commerce-client';

/** Display reference only. Always use the original UUID for authorized API calls. */
export function publicOrderCode(s:Pick<B3WebSession,'interactionId'|'reservationId'>):string|null{
 const id=s.interactionId||s.reservationId;
 if(!id||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))return null;
 return 'B3-'+id.replace(/-/g,'').slice(0,12).toUpperCase();
}

const money=(n:number)=>'S/ '+(Math.round(n*100)/100).toFixed(2);
type Field={variable:string;value:string};
function safe(fields:Field[]){
 const keys=new Set<string>();
 if(fields.length<1||fields.length>10||fields.some(f=>{
  const key=f.variable.trim().toLowerCase(),bad=keys.has(key)||!key||f.variable.length>80||!f.value.trim()||f.value.length>500||/[\x00-\x1f\x7f]/.test(f.value+f.variable);
  keys.add(key);return bad;
 }))throw Error('El detalle del formulario supera los límites autorizados.');
 return fields;
}
export function scheduledDate(date:string|undefined,time:string|undefined){
 if(!date||!time||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Fecha de reserva inválida.');
 const d=new Date(date+'T'+time+':00Z');
 if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,16)!==date+'T'+time)throw Error('Fecha de reserva inválida.');
 const [y,m,day]=date.split('-'),[h,min]=time.split(':');
 return day+'/'+m+'/'+y+' · '+(Number(h)%12||12)+':'+min+' '+(Number(h)<12?'a. m.':'p. m.');
}
export function scheduledApproval(s:B3WebSession,storeName:string){
 const when=scheduledDate(s.date,s.time),items=s.items.map(i=>i.name+' × '+i.quantity+' ('+money(i.line/100)+')').join(' · ');
 if(s.mode==='pickup'){
  return {title:'VALIDACIÓN DE RECOJO',subtitle:'Confirmar disponibilidad de productos para retiro en tienda',fields:safe([
   {variable:'Cliente',value:s.customer.firstName+' '+s.customer.lastName},
   {variable:'Celular',value:s.customer.phone},{variable:'Productos',value:items},
   {variable:'Subtotal',value:money(s.subtotal)},{variable:'Tienda de recojo',value:storeName},
   {variable:'Modalidad',value:'Recojo programado'},{variable:'Fecha y hora',value:when},
   ...(s.note?.trim()?[{variable:'Observaciones',value:s.note.trim()}]:[]),
  ])};
 }
 const used=new Set(['fecha','subtotal','dirección y referencia','productos restantes','observaciones']);
 const productFields=s.items.map(i=>{
  let label=i.name,n=2;
  while(used.has(label.toLowerCase()))label=i.name+' ('+n+++')';
  used.add(label.toLowerCase());
  return {variable:label,value:i.quantity+' × '+money(i.line/100)};
 });
 const limit=s.note?.trim()?6:7;
 const shown=productFields.length<=limit?productFields:[...productFields.slice(0,limit-1),{variable:'Productos restantes',value:productFields.slice(limit-1).map(f=>f.variable+': '+f.value).join(' · ')}];
 return {title:'VALIDACIÓN DE RESERVA',subtitle:'Confirmar disponibilidad para delivery programado',fields:safe([
  {variable:'Fecha',value:when},...shown,{variable:'Subtotal',value:money(s.subtotal)},
  {variable:'Dirección y referencia',value:[s.address,s.district,s.reference].filter(Boolean).join(', ')},
  ...(s.note?.trim()?[{variable:'Observaciones',value:s.note.trim()}]:[]),
 ])};
}
export function scheduledPayment(s:B3WebSession,input:{method:B3Method;cashAmount?:number;imageUrl?:string}){
 if(!s.interactionId||!s.form||!s.paymentMethods.includes(input.method)||!['cash','yape','plin'].includes(input.method))throw Error('Pago programado no autorizado.');
 const pickup=s.mode==='pickup',cash=input.method==='cash',total=Math.round((s.subtotal+s.deliveryFeePen)*100);
 const when=s.form.fields.find(f=>f.variable===(pickup?'Fecha y hora':'Fecha'))?.value;
 if(!when||when!==scheduledDate(s.date,s.time))throw Error('La fecha original de la reserva no coincide.');
 const original=(name:string)=>s.form?.fields.find(f=>f.variable===name)?.value||'';
 const rows:Field[]=[
  {variable:'N.º de pedido',value:publicOrderCode(s)||''},
  {variable:'Pedido',value:s.items.map(i=>i.name+' x'+i.quantity).join(', ')},
  {variable:'Subtotal',value:money(s.subtotal)},
 ];
 if(pickup)rows.push({variable:'Tienda de recojo',value:original('Tienda de recojo')},{variable:'Modalidad',value:'Recojo programado'});
 else rows.push({variable:'Delivery',value:money(s.deliveryFeePen)},{variable:'Dirección',value:[s.address,s.district,s.reference?.trim()? 'Referencia: '+s.reference.trim():undefined].filter(Boolean).join(', ')});
 rows.push({variable:'Total',value:money(total/100)});
 if(pickup)rows.push({variable:'Fecha y hora',value:when});
 else rows.unshift({variable:'Fecha',value:when});
 if(cash){
  const amount=Math.round(Number(input.cashAmount)*100);
  if(!Number.isSafeInteger(amount)||amount<total)throw Error('El efectivo no cubre el total.');
  rows.push({variable:'Paga con',value:money(amount/100)},{variable:'Vuelto',value:money((amount-total)/100)});
 }else if(!input.imageUrl||!/^https:\/\/[^\s<>"]+\/api\/v1\/mobile\/payment-receipts\/images\/[0-9a-f-]{36}\?s=[0-9a-f]{64}$/i.test(input.imageUrl)){
  throw Error('Falta un comprobante firmado.');
 }
 if(s.note?.trim())rows.push({variable:'Observaciones',value:s.note.trim()});
 return {title:(pickup?'PAGO RECOJO - ':'PAGO DE RESERVA - ')+(cash?'EFECTIVO':input.method.toUpperCase()),
  subtitle:cash?(pickup?'Confirmar pago en efectivo al retirar':'Confirmar pedido con pago en efectivo'):'Comprobante adjunto',
  ...(!cash?{imageUrl:input.imageUrl}:{}),fields:safe(rows)};
}
