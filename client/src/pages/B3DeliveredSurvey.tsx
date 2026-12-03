import {useState} from 'react';
import {submitDeliveredSurvey,type B3WebSession} from '@/lib/storefront/web-commerce-client';
import {B3CustomerActions} from './B3CustomerActions';
export function B3DeliveredSurvey({order}:{order:B3WebSession}){
 const key='b3-survey-done-'+order.createKey;
 const [done,setDone]=useState(()=>sessionStorage.getItem(key)==='1');
 const [rating,setRating]=useState(0);
 const [tags,setTags]=useState<string[]>([]);
 const [comment,setComment]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const finish=()=>{sessionStorage.setItem(key,'1');setDone(true);};
 if(order.stage!=='DELIVERED'||!order.communicationClosed||!order.interactionId)return null;
 if(done)return <B3CustomerActions/>;
 return <section className="b3-ci-return-actions">
 <strong>¿Qué tal estuvo tu pedido?</strong>
 <div style={{display:'flex',gap:6}}>{[1,2,3,4,5].map(n=><button type="button" key={n} disabled={busy} aria-label={n+' estrellas'} aria-pressed={rating===n} onClick={()=>setRating(n)} style={{fontSize:28,color:n<=rating?'#ffc34b':'#888'}}>★</button>)}</div>
 <div className="b3-ci-return-buttons">{['Sabor','Temperatura','Tiempo','Presentación','Atención'].map(t=><button type="button" key={t} disabled={busy} aria-pressed={tags.includes(t)} style={{border:tags.includes(t)?'1px solid #ff4938':undefined}} onClick={()=>setTags(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>{t}</button>)}</div>
 <textarea aria-label="Comentario opcional" placeholder="Cuéntanos más (opcional)" maxLength={500} value={comment} disabled={busy} onChange={e=>setComment(e.target.value)}/>
 {error&&<p role="alert">{error}</p>}
 <div className="b3-ci-return-buttons"><button type="button" disabled={!rating||busy} onClick={async()=>{setBusy(true);setError('');try{await submitDeliveredSurvey(order,rating,tags,comment);finish();}catch{setError('No pudimos registrar tu opinión. Intenta nuevamente.');}finally{setBusy(false);}}}>{busy?'Enviando…':'Enviar opinión'}</button><button type="button" disabled={busy} onClick={finish}>Ahora no</button></div>
 </section>;
}
