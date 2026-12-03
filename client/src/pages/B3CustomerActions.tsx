import { useState } from 'react';
import { Download, MessageCircle, Share2 } from 'lucide-react';

/** Optional native install prompt; the browser decides whether installation is available. */
type InstallPrompt = Event & { prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}> };
let deferredPrompt:InstallPrompt|null=null;
if(typeof window!=='undefined'){
 window.addEventListener('beforeinstallprompt',event=>{
   event.preventDefault();
   deferredPrompt=event as InstallPrompt;
 });
 window.addEventListener('appinstalled',()=>{deferredPrompt=null;});
}
const officialWeb='https://pollosb3.com/carta';

export function B3CustomerActions({installOnly=false}:{installOnly?:boolean}={}){
 const [installHelp,setInstallHelp]=useState(false);
 const [installed,setInstalled]=useState(()=>window.matchMedia('(display-mode: standalone)').matches||Boolean((navigator as Navigator & {standalone?:boolean}).standalone));
 const install=async()=>{
  if(deferredPrompt){
   const prompt=deferredPrompt;
   deferredPrompt=null;
   await prompt.prompt();
   const result=await prompt.userChoice;
   setInstalled(result.outcome==='accepted');
  }else setInstallHelp(true);
 };
 const share=async()=>{
  const payload={title:'Pollos B3',text:'Conoce la carta de Pollos B3',url:officialWeb};
  if(navigator.share){
   try{await navigator.share(payload);return;}catch{return;}
  }
  window.open('https://wa.me/?text='+encodeURIComponent(payload.text+' '+payload.url),
    '_blank','noopener,noreferrer');
 };
 if(installed)return null;
 return <section className="b3-ci-return-actions" aria-label="Vuelve a disfrutar Pollos B3">
  <strong>¡Lleva Pollos B3 contigo!</strong>
  <p>Instala nuestra aplicación y pide más rápido la próxima vez.</p>
  <div className="b3-ci-return-buttons">
   <button type="button" onClick={()=>void install()}><Download size={18}/> {installed?'Aplicación añadida':'Instalar Pollos B3'}</button>
   {!installOnly&&<><button type="button" onClick={()=>void share()}><Share2 size={18}/> Compartir Carta</button>
   <a href={'https://wa.me/?text='+encodeURIComponent('Conoce la carta de Pollos B3 '+officialWeb)}
     target="_blank" rel="noopener noreferrer"><MessageCircle size={18}/> Enviar por WhatsApp</a></>}
  </div>
  {installHelp&&<p role="status">Para instalar: en Android abre el menú de Chrome y elige «Instalar aplicación».
   En iPhone abre Safari → Compartir → «Añadir a pantalla de inicio».</p>}
  {!installOnly&&<small>No enviamos mensajes automáticos ni registramos suscripciones sin consentimiento y una integración autorizada.</small>}
 </section>;
}
