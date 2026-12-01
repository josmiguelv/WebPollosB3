import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowUpRight, Check, Maximize2, Share2, X } from 'lucide-react';
import type { B3Product } from '@/lib/storefront/catalog';
import { soles } from '@/lib/storefront/catalog';
import './recommended-combo-modal.css';
import { SilentSteamProductVideo } from './CartaInmersiva';

type Props = {
  product:B3Product;
  onClose:()=>void;
  onAdd:(product:B3Product)=>void;
};

// Vista de recomendados: foto + nombre/descripcion/precio + dos CTA.
// No crea productos, precios ni enlaces sociales ajenos al catálogo publicado.
export function RecommendedComboModal({product,onClose,onAdd}:Props){
  const [expanded,setExpanded]=useState(false);
  const [shareFallback,setShareFallback]=useState(false);
  const [copyNotice,setCopyNotice]=useState('');
  const closeRef=useRef<HTMLButtonElement>(null);
  const dialogRef=useRef<HTMLElement>(null);
  const price=product.variants.filter(v=>v.available!==false)
    .reduce<number|null>((min,v)=>min===null||v.price<min?v.price:min,null);
  const link=new URL('/carta',window.location.origin);
  link.searchParams.set('producto',product.id);
  const url=link.toString();
  const text=`Mira ${product.name} en la Carta oficial de Pollos B3.`;

  useEffect(()=>{
    const root=document.getElementById('root');
    const previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
    const previousOverflow=document.body.style.overflow;
    if(root)root.inert=true;
    document.body.style.overflow='hidden';
    closeRef.current?.focus({preventScroll:true});
    const handleKey=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){
        event.preventDefault();
        if(expanded)setExpanded(false);else onClose();
        return;
      }
      if(event.key!=='Tab'||!dialogRef.current)return;
      const controls=Array.from(dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled),a[href],input:not(:disabled),[tabindex]:not([tabindex="-1"])'
      )).filter(el=>el.getClientRects().length>0);
      if(!controls.length){event.preventDefault();return;}
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&(document.activeElement===first||!dialogRef.current.contains(document.activeElement))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey&&(document.activeElement===last||!dialogRef.current.contains(document.activeElement))){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',handleKey);
    return()=>{
      document.removeEventListener('keydown',handleKey);
      document.body.style.overflow=previousOverflow;
      if(root)root.inert=false;
      if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
    };
  },[expanded,onClose]);
  const share=async()=>{
    if(typeof navigator.share==='function'){
      try{
        await navigator.share({title:product.name+' · Pollos B3',text,url});
        return;
      }catch(err){
        if(err instanceof DOMException&&err.name==='AbortError')return;
      }
    }
    setShareFallback(true);
  };
  const copy=async()=>{
    try{await navigator.clipboard.writeText(url);setCopyNotice('Enlace copiado.');}
    catch{setCopyNotice('Selecciona el enlace para copiarlo.');}
  };
  const accept=()=>{
    if(!product.available||price===null)return;
    onAdd(product);
  };

  return createPortal(
    <div className="b3-recommended-backdrop" role="presentation">
      <section ref={dialogRef} className="b3-recommended-dialog" role="dialog"
        aria-modal="true" aria-labelledby="b3-recommended-title"
        aria-describedby="b3-recommended-description">
        <header className="b3-recommended-top">
          <button type="button" className="b3-recommended-enlarge"
            onClick={()=>setExpanded(value=>!value)}>
            <Maximize2 size={18}/>{expanded?'Volver a la ficha':'Ver en grande'}
          </button>
          <button ref={closeRef} type="button" className="b3-recommended-close"
            aria-label="Cerrar detalle del combo" onClick={onClose}><X size={25}/></button>
        </header>
        <div className={'b3-recommended-photo'+(expanded?' is-expanded':'')}>
          {product.videoUrl ? <SilentSteamProductVideo key={product.videoUrl} url={product.videoUrl} poster={product.imageUrl} active/> : product.imageUrl?
            <img src={product.imageUrl} alt={`Imagen de ${product.name}`}
              loading="eager" decoding="async"/>:
            <div className="b3-recommended-no-photo">Imagen del combo por publicar</div>}

        </div>
        {!expanded&&<>
          <div className="b3-recommended-information">
            <div className="b3-recommended-heading">
              <h2 id="b3-recommended-title">{product.name}</h2>
              <strong>{price===null?'Consultar':soles(price)}</strong>
            </div>
            <p id="b3-recommended-description">
              {product.description?.trim()||'Consulta las presentaciones disponibles para este combo.'}
            </p>
          </div>
          <div className="b3-recommended-actions">
            <button type="button" className="b3-recommended-add"
              disabled={!product.available||price===null} onClick={accept}>
              Agregar al pedido · {price===null?'Consultar':soles(price)}
            </button>
            <button type="button" className="b3-recommended-share"
              onClick={()=>void share()}><Share2 size={21}/> Compartir este plato</button>
          </div>
          {shareFallback&&<div className="b3-recommended-share-options">
            <p>Comparte el enlace en tu aplicación favorita.</p>
            <a href={`https://wa.me/?text=${encodeURIComponent(text+' '+url)}`}
              target="_blank" rel="noopener noreferrer">WhatsApp <ArrowUpRight size={14}/></a>
            <a href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}
              target="_blank" rel="noopener noreferrer">Telegram <ArrowUpRight size={14}/></a>
            <button type="button" onClick={()=>void copy()}><Check size={15}/> Copiar enlace</button>
            <input aria-label="Enlace para compartir" readOnly value={url}
              onFocus={e=>e.currentTarget.select()}/>
            {copyNotice&&<small role="status">{copyNotice}</small>}
          </div>}
        </>}
      </section>
    </div>,document.body
  );
}
