import {useEffect,useRef,useState} from 'react';
import {X,MapPin,Clock3,Navigation,Share2,Flame,Heart,Users,Smartphone} from 'lucide-react';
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
 <section className="b3-info-hero"><img src="/brand/pollos-b3-logo.png" alt="Pollos B3"/><span>SOMOS POLLOS B3</span><h2>La pollería más viral de Santa Anita</h2><p>Mucho sabor. Grandes momentos. Una pasión por compartir.</p></section>
 <section className="b3-info-story"><h3>¿Quiénes somos?</h3><p>Somos Pollos B3, una marca peruana que celebra el sabor del pollo a la brasa y esos momentos especiales que disfrutamos alrededor de una mesa.</p><p>Nuestra esencia combina sabor, alegría y cercanía con nuestra comunidad.</p></section>
 <section className="b3-info-story"><h3>Nuestra esencia</h3><div className="b3-info-values">{[{Icon:Flame,label:'Pasión por el sabor'},{Icon:Heart,label:'Atención cercana'},{Icon:Users,label:'Unión familiar'},{Icon:Smartphone,label:'Innovación digital'}].map(({Icon,label})=><div key={label}><Icon size={27}/><strong>{label}</strong></div>)}</div></section>
 <section className="b3-info-story"><h3>Una nueva forma de disfrutar B3</h3><p>Explora nuestra carta, realiza pedidos, programa tus compras y conversa con nuestro equipo desde tu celular.</p></section>
 {social.length>0&&<section className="b3-info-story"><h3>¡Únete a nuestra comunidad!</h3><div className="b3-info-social">{social.map(([name,url])=><a key={name} href={url} target="_blank" rel="noopener noreferrer">{name}</a>)}</div></section>}
 <details className="b3-info-locations"><summary><MapPin size={19}/> Nuestros locales y horarios</summary>
 
 {stores.length?stores.map(store=><article key={store.id}><strong>{store.name}</strong><p>{store.address}</p>{store.hoursLabel&&<p><Clock3 size={16}/> {store.hoursLabel}</p>}{store.weeklyHours&&<details><summary>Horarios de atención</summary>{[['mon','Lunes'],['tue','Martes'],['wed','Miércoles'],['thu','Jueves'],['fri','Viernes'],['sat','Sábado'],['sun','Domingo']].map(([day,label])=>{const h=store.weeklyHours?.[day];return <p key={day}>{label}: {h?.open&&h?.close?h.open+' – '+h.close:'Consultar horario'}</p>;})}</details>}<a href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(store.latitude!=null&&store.longitude!=null?store.latitude+','+store.longitude:store.address+', Perú')} target="_blank" rel="noopener noreferrer"><Navigation size={17}/> Cómo llegar</a></article>):<p>Consulta la disponibilidad de locales más tarde.</p>}
 </details>
 <B3CustomerActions installOnly/>
 <button type="button" className="b3-info-share" onClick={()=>void share()}><Share2 size={18}/> {copied?'Enlace copiado':'Compartir Pollos B3'}</button>
 <div className="b3-info-finale">¡El sabor que se hace viral!</div><p className="b3-info-footer">POLLOS B3 · Santa Anita, Perú</p><button type="button" onClick={onClose}>Volver a la carta</button>
 </div></dialog>;
}
