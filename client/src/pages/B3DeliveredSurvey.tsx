import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {CheckCircle2,X} from 'lucide-react';
import {submitDeliveredSurvey,type B3WebSession} from '@/lib/storefront/web-commerce-client';
import {B3CustomerActions} from './B3CustomerActions';
import './b3-delivered-survey.css';
export function B3DeliveredSurvey({order}:{order:B3WebSession}){
 const key='b3-survey-done-'+order.createKey;
 const seenKey=key+'-seen';
 const eligible=order.stage==='DELIVERED'&&!!order.communicationClosed&&!!order.interactionId;
 const [done,setDone]=useState(()=>sessionStorage.getItem(key)==='1');
 const [open,setOpen]=useState(false);
 const [rating,setRating]=useState(0);
 const [tags,setTags]=useState<string[]>([]);
 const [comment,setComment]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 useEffect(()=>{if(eligible&&!done&&!sessionStorage.getItem(seenKey)){sessionStorage.setItem(seenKey,'1');setOpen(true);}},[eligible,done,seenKey]);
 useEffect(()=>{const node=dialog.current;if(open&&node&&!node.open)node.showModal();return ()=>{if(node?.open)node.close();};},[open]);
 const finish=()=>{sessionStorage.setItem(key,'1');setDone(true);};
 if(!eligible)return null;
 return <>
 {!done&&<button type="button" className="b3-survey-reopen" onClick={()=>setOpen(true)}>Calificar pedido</button>}
 {open&&createPortal(<dialog ref={dialog} className="b3-survey-dialog" aria-labelledby={'survey-title-'+order.createKey} onCancel={e=>{e.preventDefault();if(!busy)setOpen(false);}}>
 <div className="b3-survey-shell">
 <header><span>POLLOS B3</span><button type="button" aria-label="Cerrar encuesta" disabled={busy} onClick={()=>setOpen(false)}><X size={24}/></button></header>
 <div className="b3-survey-hero"><CheckCircle2 size={48}/><h2 id={'survey-title-'+order.createKey}>¡Gracias por tu pedido!</h2><p>Tu pedido ha sido entregado.</p></div>
 {!done?<><h3>¿Cómo fue tu experiencia?</h3>
 <div className="b3-survey-stars">{[1,2,3,4,5].map(n=><button type="button" key={n} disabled={busy} aria-label={n+' estrellas'} aria-pressed={rating===n} onClick={()=>setRating(n)} data-selected={n<=rating}>★</button>)}</div>
 <p className="b3-survey-rating" aria-live="polite">{['Elige una calificación','Muy mala','Mala','Regular','Buena','¡Excelente!'][rating]}</p>
 <p>¿Qué podemos destacar o mejorar?</p>
 <div className="b3-survey-tags">{['Sabor','Temperatura','Tiempo','Presentación','Atención'].map(t=><button type="button" key={t} disabled={busy} aria-pressed={tags.includes(t)} onClick={()=>setTags(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>{t}</button>)}</div>
 <textarea aria-label="Comentario opcional" placeholder="Cuéntanos más (opcional)" maxLength={500} value={comment} disabled={busy} onChange={e=>setComment(e.target.value)}/>
 {error&&<p role="alert">{error}</p>}
 <button className="b3-survey-primary" type="button" disabled={!rating||busy} onClick={async()=>{setBusy(true);setError('');try{await submitDeliveredSurvey(order,rating,tags,comment);finish();}catch{setError('No pudimos registrar tu opinión. Intenta nuevamente.');}finally{setBusy(false);}}}>{busy?'Enviando…':'Enviar mi opinión'}</button></>:<p role="status">¡Gracias por compartir tu opinión!</p>}
 <B3CustomerActions installOnly/>
 <button className="b3-survey-finish" type="button" disabled={busy} onClick={()=>setOpen(false)}>{done?'Finalizar':'Ahora no, finalizar'}</button>
 </div></dialog>,document.body)}
 </>;
}
