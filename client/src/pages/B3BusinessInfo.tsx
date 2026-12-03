import {useEffect,useRef,useState} from 'react';
import {X,MapPin,Clock3,Navigation,Share2,Phone} from 'lucide-react';
import type {B3Store} from '@/lib/storefront/catalog';
import {B3CustomerActions} from './B3CustomerActions';
import './b3-business-info.css';
export function B3BusinessInfo({stores,onClose}:{stores:B3Store[];onClose:()=>void}){
 const ref=useRef<HTMLDialogElement>(null);
 const [copied,setCopied]=useState(false);
 useEffect(()=>{const el=ref.current;el?.showModal();return ()=>el?.close();},[]);
 const social=[['Instagram',import.meta.env.VITE_B3_INSTAGRAM_URL],['TikTok',import.meta.env.VITE_B3_TIKTOK_URL],['Facebook',import.meta.env.VITE_B3_FACEBOOK_URL]].filter(([,url])=>{try{return !!url&&new URL(url).protocol==='https:';}catch{return false;}});
 const share=async()=>{const url='https://www.pollosb3.com/carta';try{if(navigator.share)await navigator.share({title:'Pollos B3',url});else{await navigator.clipboard.writeText(url);setCopied(true);}}catch{/* user cancelled or unavailable */}};
 return <dialog ref={ref} className="b3-business-info" aria-labelledby="b3-info-title" onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
 <div className="b3-info-body">
 <header><h2 id="b3-info-title">Conoce Pollos B3</h2><button type="button" aria-label="Cerrar información" onClick={onClose}><X size={22}/></button></header>
 <div className="b3-info-intro"><img src="/brand/pollos-b3-logo.png" alt="Pollos B3"/><p>Pollo a la brasa, papas y combos para disfrutar en familia. Santa Anita · Lima, Perú.</p></div>
 <h3><MapPin size={19}/> Nuestros locales</h3>
 {stores.length?stores.map(store=><article key={store.id}><strong>{store.name}</strong><p>{store.address}</p>{store.hoursLabel&&<p><Clock3 size={16}/> {store.hoursLabel}</p>}{store.weeklyHours&&<details><summary>Horarios de atención</summary>{[['mon','Lunes'],['tue','Martes'],['wed','Miércoles'],['thu','Jueves'],['fri','Viernes'],['sat','Sábado'],['sun','Domingo']].map(([day,label])=>{const h=store.weeklyHours?.[day];return <p key={day}>{label}: {h?.open&&h?.close?h.open+' – '+h.close:'Consultar horario'}</p>;})}</details>}<a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(store.latitude!=null&&store.longitude!=null?store.latitude+','+store.longitude:store.address+', Perú')} target="_blank" rel="noopener noreferrer"><Navigation size={17}/> Cómo llegar</a>{/nogales/i.test(store.name)&&<a href="tel:+51923588645"><Phone size={17}/> Delivery Nogales: 923 588 645</a>}</article>):<p>Consulta la disponibilidad de locales más tarde.</p>}
 {social.length>0&&<><h3>Redes sociales</h3><div className="b3-info-social">{social.map(([name,url])=><a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}</div></>}
 <B3CustomerActions installOnly/>
 <button type="button" className="b3-info-share" onClick={()=>void share()}><Share2 size={18}/> {copied?'Enlace copiado':'Compartir Pollos B3'}</button>
 </div></dialog>;
}
