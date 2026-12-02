import { getB3ApiOrigin } from './api-base';

export function cashBreakdown(total:number,exact:boolean,input:string){
  const totalCents=Math.round(total*100);
  const raw=input.trim().replace(',','.');
  const amountCents=exact?totalCents:/^\d{1,9}(?:\.\d{1,2})?$/.test(raw)?Math.round(Number(raw)*100):NaN;
  const valid=Number.isSafeInteger(totalCents)&&totalCents>=0&&Number.isSafeInteger(amountCents)&&amountCents>=totalCents;
  return {valid,amountCents,changeCents:valid?amountCents-totalCents:0};
}
export async function downloadPaymentArtwork(url:string,label:string){
  const parsed=new URL(url,window.location.origin);
  const mobilePrefix='/api/v1/mobile/images/';
  const proxyPrefix='/b3-mobile-images/';
  if(parsed.username||parsed.password||parsed.hash)throw Error('Imagen de pago inválida.');
  if(parsed.origin===getB3ApiOrigin()&&parsed.pathname.startsWith(mobilePrefix)&&
    (import.meta.env.DEV||import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY==='true')){
    // Existing proxy only; never send credentials or change the original QR bytes.
    parsed.href=window.location.origin+proxyPrefix+parsed.pathname.slice(mobilePrefix.length)+parsed.search;
  }
  if(!((parsed.origin===window.location.origin&&parsed.pathname.startsWith(proxyPrefix))||
    (parsed.origin===getB3ApiOrigin()&&parsed.protocol==='https:')))throw Error('La imagen no pertenece al Integrador.');
  const response=await fetch(parsed.href,{credentials:'omit',cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('No se pudo descargar el QR oficial.');
  const blob=await response.blob();
  const extensions:Record<string,string>={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/avif':'avif'};
  const extension=extensions[blob.type];
  if(!extension||!blob.size||blob.size>10*1024*1024)throw Error('La imagen de pago no tiene un formato de descarga válido.');
  const objectUrl=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=objectUrl;a.download='Pollos-B3-'+label.toLowerCase()+'.'+extension;
  document.body.appendChild(a);a.click();a.remove();
  window.setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);
}
