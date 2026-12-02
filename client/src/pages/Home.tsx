import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Flame, Heart, Instagram, MapPin, Menu, MessageCircle, Minus, Navigation, Plus, RotateCcw, Search, Share2, ShoppingBag, Sparkles, Store, Truck, UserRound, UtensilsCrossed, X } from 'lucide-react';
import { B3Catalog, B3Product, B3Story, designFixtures, editorialStories, loadPublicCatalog, soles, referenceMedia } from '@/lib/storefront/catalog';
import { applyMobileConfig, mergeProductsAdditively } from '@/lib/storefront/mobile-config-adapter';
import { loadMobileConfig, cacheMobileProducts } from '@/lib/storefront/mobile-config';
import { SpinCanvas } from '@/features/menu/SpinCanvas';
import { SiteLink, navigate, useRoute, pageTitles, B3_CARTA_PILOT } from '@/lib/navigation';
import { AboutPage, AccountPage, CartPage, CheckoutPage, CommercialHero, FeaturedIntro, HelpPage, HomePathways, NotFoundPage, OrdersPage, PromotionsPage } from './CommercialViews';
import './premium.css';
import './menu-express.css';
import './quantity-popup.css';
import { CartaInmersiva } from './CartaInmersiva';
import { WEB_ORDERS_CHANGED, readWebOrderHistory, clearFinishedWebSession, acknowledgeCartSettlement } from '@/lib/storefront/web-commerce-client';
import { reconcilePurchasedCart } from '@/lib/storefront/cart-settlement';
import { RecommendedComboModal } from './RecommendedComboModal';
import { showDemoCatalog } from '@/lib/storefront/web-qa-config';

type Notice = { title: string; text: string } | null;
export type CartItem = { key: string; productId: string; name: string; variant: string; unit: number; extras: string[]; qty: number; isCombo?: boolean };
export type Delivery = { mode: 'delivery' | 'pickup'; address: string; storeId: string; coords?: { latitude: number; longitude: number } };
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const imgLogo = '/brand/pollos-b3-logo.png';
const labelFor = (s: string) => s.toUpperCase();
const panelIn = { initial: { opacity: 0, y: 26 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: 15 }, transition: { duration: .34 } };

function usePublicStore() {
  const preview = showDemoCatalog();
  const blank: B3Catalog = { products: [], categories: [], stories: [], stores: [] };
  // A previous device cache is not proof that a product is still published.
  // The official menu is displayed only after a valid live response.
  const [value, setValue] = useState<B3Catalog>(() => preview ? designFixtures : blank);
  const [error, setError] = useState('');
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    const synchronize = async () => {
      // Fetch both public sources independently, then merge deterministically.
      // In particular, an older catalog must never overwrite mobile stores/products.
      const [catalog, mobile] = await Promise.allSettled([
        loadPublicCatalog(abort.signal),
        loadMobileConfig(abort.signal),
      ]);
      if (abort.signal.aborted) return;
      let next: B3Catalog = preview ? designFixtures : { products: [], categories: [], stories: [], stores: [] };
      if (catalog.status === 'fulfilled' && catalog.value) {
        const existing = catalog.value;
        next = mergeProductsAdditively(
          { ...next, stores: existing.stores, stories: existing.stories, comboDiscounts: existing.comboDiscounts },
          existing.products, existing.categories,
        );
      }
      if (mobile.status === 'fulfilled') {
        // This full published response is authoritative for stores AND products.
        // Never revive retired products from older browser sessions.
        next = applyMobileConfig(next, mobile.value);
        cacheMobileProducts(mobile.value);
        setConnected(true);
        setError('');
      } else {
        setConnected(catalog.status === 'fulfilled' && catalog.value !== null);
        setError('No se pudo sincronizar la configuración móvil: '
          + (mobile.reason instanceof Error ? mobile.reason.message : 'API temporalmente no disponible.'));
      }
      setValue(next);
    };
    void synchronize();
    return () => abort.abort();
  }, [preview]);
  const demo = value.products.some(product => product.id.startsWith('demo-'));
  return { data: value, demo, connected, error };
}

function usePersistentCart(publishedIds: Set<string> | null) {
  const [draft,setDraft]=useState<{items:CartItem[];settled:string[]}>(()=>{
    try{
      const v2=JSON.parse(localStorage.getItem('b3-storefront-draft-v2')||'null');
      const source=Array.isArray(v2?.items)?v2.items:JSON.parse(localStorage.getItem('b3-storefront-draft-v1')||'[]');
      const items=Array.isArray(source)?source.filter((item):item is CartItem=>!!item&&typeof item==='object'&&typeof item.key==='string'&&Number.isFinite(item.unit)&&Number.isInteger(item.qty)&&item.qty>0):[];
      return {items,settled:Array.isArray(v2?.settled)?v2.settled.filter((id:unknown)=>typeof id==='string'):[]};
    }catch{return {items:[],settled:[]};}
  });
  const draftRef=useRef(draft);
  const commit=(next:{items:CartItem[];settled:string[]})=>{
    // Persist purchased quantities and their public interaction IDs together.
    // No access key is stored in localStorage. Keep the legacy basket mirror.
    try{localStorage.setItem('b3-storefront-draft-v2',JSON.stringify(next));}
    catch{return false;}
    draftRef.current=next;setDraft(next);
    try{localStorage.setItem('b3-storefront-draft-v1',JSON.stringify(next.items));}catch{}
    return true;
  };
  const change=(fn:(old:CartItem[])=>CartItem[])=>{
    const next={...draftRef.current,items:fn(draftRef.current.items)};
    if(!commit(next)){draftRef.current=next;setDraft(next);}
  };
  useEffect(()=>{
    const settle=()=>{
      for(const order of readWebOrderHistory().filter(s=>s.cartSettlementPending)){
        const result=reconcilePurchasedCart(draftRef.current,order);
        if(result===draftRef.current||commit(result))acknowledgeCartSettlement(order.createKey);
      }
    };
    const recover=()=>{clearFinishedWebSession();settle();};
    window.addEventListener(WEB_ORDERS_CHANGED,settle);
    recover();
    window.addEventListener('focus',recover);
    return ()=>{window.removeEventListener(WEB_ORDERS_CHANGED,settle);window.removeEventListener('focus',recover);};
  },[]);
  useEffect(()=>{
    if(!publishedIds)return;
    const old=draftRef.current.items,current=old.filter(item=>publishedIds.has(item.productId));
    if(current.length!==old.length)change(()=>current);
  },[publishedIds]);
  const add=(item:CartItem)=>change(old=>{
    const found=old.find(entry=>entry.key===item.key);
    return found?old.map(entry=>entry.key===item.key?{...entry,qty:Math.min(99,entry.qty+item.qty)}:entry):[...old,item];
  });
  const setQty=(key:string,count:number)=>change(old=>old.map(item=>item.key===key?{...item,qty:Math.min(99,count)}:item).filter(item=>item.qty>0));
  const cart=draft.items;
  return {cart,add,setQty,total:cart.reduce((sum,i)=>sum+i.qty*i.unit,0),count:cart.reduce((sum,i)=>sum+i.qty,0)};
}

function useBodyLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [enabled]);
}
function Reveal({ children, className = '', delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  return <motion.div className={className} initial={reduced ? false : { opacity: 0, y: 34 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .12 }} transition={{ duration: reduced ? 0 : .7, delay, ease: [.2, .8, .2, 1] }}>{children}</motion.div>;
}
function BrandImage({ className = '' }: { className?: string }) { return <img src={imgLogo} alt="Pollos B3" className={`b3-logo ${className}`} draggable={false} />; }
function BrandGlyph({ label = 'B3' }: { label?: string }) { return <span aria-hidden="true" className="brand-glyph">{label}</span>; }
function ProductArt({ product, featured = false, isDetail = false }: { product: B3Product; featured?: boolean; isDetail?: boolean }) {
  const art = <div className={`product-art product-art--${product.kind} ${featured ? 'product-art--large' : ''} ${isDetail ? 'product-art--detail' : ''}`}>
    <span className="product-art-oval"/><span className="product-art-orbit product-art-orbit--one"/><span className="product-art-orbit product-art-orbit--two"/>
    <span className="product-art-top">POLLOS B3 · SANTA ANITA</span>
    <span className="product-art-digits">{product.kind === 'pollo' ? '01' : product.kind === 'bebida' ? '03' : product.kind === 'combo' ? '02' : '04'}</span>
    <span className="product-art-sub">{product.kind === 'pollo' ? 'EL CLÁSICO DE LA BRASA' : product.kind === 'combo' ? 'PARA COMPARTIR' : product.kind === 'bebida' ? 'REFRESCA TU MOMENTO' : 'A TU MANERA'}</span>
  </div>;
  if (isDetail && product.kind === 'pollo' && product.spinFrames?.length) return <SpinCanvas urls={product.spinFrames} alt={`${product.name}, vista interactiva de giro`}/>;
  if (product.videoUrl && !isDetail) return <VisibleProductVideo url={product.videoUrl} poster={product.imageUrl} label={product.name}/>;
  if (product.imageUrl) return <div className="product-photo-wrap">
    {art}
    <img className="product-photo" src={product.imageUrl} alt={product.name} loading={isDetail ? 'eager' : 'lazy'} decoding="async" onError={event => {event.currentTarget.style.display = 'none';}}/>
    {product.id.startsWith('demo-') && <span className="photo-reference-pill">FOTO REFERENCIAL · NO ES PRODUCTO OFICIAL</span>}
  </div>;
  return art;
}

function VisibleProductVideo({ url, poster, label }: { url: string; poster?: string; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const node = video.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting && !reduceMotion()) node.play().catch(() => undefined);
      else node.pause();
    }, { threshold: .25 });
    observer.observe(node);
    return () => { observer.disconnect(); node.pause(); };
  }, []);
  return <video ref={video} aria-label={label} className="product-photo" src={url} poster={poster} muted playsInline loop preload="none"/>;
}

const heroSlides = [
  { eyebrow: 'SANTA ANITA · UNA FORMA DIFERENTE DE DISFRUTAR', top: 'EL ANTOJO', bottom: 'TIENE NOMBRE.', accent: 'POLLOS B3.', color: 'red' },
  { eyebrow: 'TU MOMENTO · TU ELECCIÓN', top: 'EL SABOR', bottom: 'SE COMPARTE.', accent: 'A LO B3.', color: 'amber' },
  { eyebrow: 'EXPERIENCIA INTERACTIVA', top: 'MÍRALO.', bottom: 'ELÍGELO.', accent: 'DISFRÚTALO.', color: 'red' },
];
// En Carta piloto: barra 2,75 s + salida de 0,25 s = 3,00 s totales.
const CARTA_SPLASH_TOTAL_MS = 3000;
const CARTA_SPLASH_EXIT_MS = 250;
const CARTA_SPLASH_PROGRESS_MS = CARTA_SPLASH_TOTAL_MS - CARTA_SPLASH_EXIT_MS;
const STANDARD_INTRO_MS = 1900;
function Intro({ onDone, pilot = false }: { onDone: () => void; pilot?: boolean }) {
  const reduced = useReducedMotion();
  const [percent, setPercent] = useState(1);
  // Keep the Android splash geometry, gold progress and fixed three-second
  // presentation. Its 1–100 counter must not restart on parent re-renders.
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  useEffect(() => {
    if (reduced) { onDoneRef.current(); return; }
    let frame = 0;
    const startTime = performance.now();
    const tick = (time: number) => {
      if (pilot) {
        const progress = Math.min(1, (time - startTime) / CARTA_SPLASH_PROGRESS_MS);
        setPercent(Math.min(100, 1 + Math.floor(99 * progress)));
        if (progress < 1) frame = window.requestAnimationFrame(tick);
      }
    };
    if (pilot) frame = window.requestAnimationFrame(tick);
    const timer = window.setTimeout(() => {
      if (pilot) setPercent(100);
      onDoneRef.current();
    }, pilot ? CARTA_SPLASH_PROGRESS_MS : STANDARD_INTRO_MS);
    return () => { window.clearTimeout(timer); window.cancelAnimationFrame(frame); };
  }, [pilot, reduced]);
  return <motion.div className={pilot ? 'intro-overlay b3-mobile-splash' : 'intro-overlay'}
    initial={{ opacity: 1 }}
    exit={{ opacity: 0, transition: { duration: pilot ? CARTA_SPLASH_EXIT_MS / 1000 : .4 } }}
    onClick={pilot ? undefined : onDone}
    role={pilot ? undefined : 'button'}
    tabIndex={pilot ? undefined : 0}
    onKeyDown={pilot ? undefined : event => { if (event.key === 'Enter') onDone(); }}
    aria-label={pilot ? 'Preparando Pollos B3' : 'Omitir presentación'}>
    {pilot ? <div className="b3-mobile-splash-stage" aria-label="Pollos B3">
      {/* Arte B3 de alta nitidez: gallo, logo, dorado y asador integrados.
          No duplicar el logo ni hornear la barra dinámica dentro del fondo. */}
      <img className="b3-mobile-splash-art"
        src="/brand/b3-splash-sharp-v2.avif" width={941} height={1672}
        alt="Pollos B3, pollos a la brasa"
        loading="eager" decoding="sync" fetchPriority="high"
        onError={event => {
          if (!event.currentTarget.src.endsWith('b3-splash-sharp-v2.webp')) {
            event.currentTarget.src = '/brand/b3-splash-sharp-v2.webp';
          }
        }}/>
      <div className="b3-mobile-splash-load">
        <div className="b3-mobile-splash-percent">CARGANDO <span>{String(percent).padStart(2,'0')} %</span></div>
        <div className="b3-mobile-splash-track" role="progressbar"
          aria-label="Preparando la carta" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <i style={{width:percent+'%'}}/>
        </div>
        <div className="b3-mobile-splash-detail">PREPARANDO TU EXPERIENCIA</div>
      </div>
    </div> : <>
      <div className="intro-ring"><BrandImage className="intro-logo"/></div>
      <div className="intro-subtitle">LA POLLERÍA MÁS VIRAL DE SANTA ANITA</div>
      <span className="intro-skip">TOCA PARA CONTINUAR <ArrowRight size={14}/></span>
    </>}
  </motion.div>;
}
function Hero({ onOrder, preview }: { onOrder: () => void; preview: boolean }) {
  const [slide, setSlide] = useState(0);
  const pointer = useRef<number | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => { if (reduced) return; const timer = window.setInterval(() => setSlide(s => (s + 1) % heroSlides.length), 5800); return () => clearInterval(timer); }, [reduced]);
  const move = (delta: number) => setSlide(s => (s + delta + heroSlides.length) % heroSlides.length);
  const item = heroSlides[slide];
  const previewShot = [referenceMedia.brasa, referenceMedia.fuego, referenceMedia.combo][slide];
  return <section className="b3-hero" id="inicio" aria-label="Bienvenidos a Pollos B3" onTouchStart={event => { pointer.current = event.touches[0].clientX; }} onTouchEnd={event => { if (pointer.current === null) return; const diff = event.changedTouches[0].clientX - pointer.current; if (Math.abs(diff) > 55) move(diff < 0 ? 1 : -1); pointer.current = null; }}>
    <div className="hero-static-grain" aria-hidden="true"/>
    <div className="hero-inner">
      <div className="hero-editorial">
        <div className="hero-overline"><span className="overline-stroke"/>{item.eyebrow}</div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div className="hero-slide-copy" key={slide} initial={reduced ? false : { opacity: 0, x: 42 }} animate={{ opacity: 1, x: 0 }} exit={reduced ? undefined : { opacity: 0, x: -40 }} transition={{ duration: reduced ? 0 : .55, ease: [.22, 1, .36, 1] }}>
            <h1>{item.top}<br/>{item.bottom}<br/><em>{item.accent}</em></h1>
            <p>Una experiencia con identidad propia, hecha para elegir a tu manera.</p>
          </motion.div>
        </AnimatePresence>
        <div className="hero-actions-modern"><SiteLink className="b3-pill b3-pill--red" to="/carta">EXPLORAR LA CARTA <ArrowUpRight size={18}/></SiteLink><button className="b3-pill b3-pill--outline" onClick={onOrder}>¿CÓMO VAS A PEDIR? <ArrowRight size={17}/></button></div>
        <div className="hero-slide-controls"><span className="hero-count">0{slide + 1} <i/> 0{heroSlides.length}</span><div className="hero-pagination" aria-label="Diapositivas">{heroSlides.map((s, idx) => <button key={s.top} type="button" aria-label={`Ver presentación ${idx + 1}`} aria-current={idx === slide ? 'true' : undefined} onClick={() => setSlide(idx)} className={idx === slide ? 'active' : ''}/>)}</div><div className="hero-arrows"><button onClick={() => move(-1)} aria-label="Anterior"><ArrowLeft size={17}/></button><button onClick={() => move(1)} aria-label="Siguiente"><ArrowRight size={17}/></button></div></div>
      </div>
      <div className={`hero-brand-stage${preview ? ' hero-brand-stage--reference' : ''}`} aria-label="Identidad oficial de Pollos B3">
        {preview && <AnimatePresence mode="wait" initial={false}><motion.div key={slide} className="hero-preview-shot" initial={reduced ? false : { opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={reduced ? undefined : { opacity: 0, scale: .97 }} transition={{duration:reduced ? 0 : .55}}><img src={previewShot.url} alt={previewShot.alt} loading="eager" decoding="async" onError={e=>{e.currentTarget.style.display='none';}}/><span>FOTOGRAFÍA REFERENCIAL · NO ES POLLOS B3</span></motion.div></AnimatePresence>}
        <div className="stage-halo stage-halo--outer"/><div className="stage-halo stage-halo--inner"/><div className="stage-red-ring"/>
        <span className="stage-side-text">UN SABOR QUE SE VIVE</span>
        <BrandImage className="hero-brand-image"/>
        <div className="stage-index"><span>POLLOS B3</span><span>EST. SANTA ANITA</span></div>
      </div>
    </div>
    <a className="hero-scroll-cue" href="#momentos"><ArrowDown size={16}/> DESLIZA PARA DESCUBRIR</a>
  </section>;
}

function Stories({ stories, onProduct, demo }: { stories: B3Story[]; onProduct: (id: string) => void; demo: boolean }) {
  const [current, setCurrent] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [seen, setSeen] = useState<string[]>([]);
  const video = useRef<HTMLVideoElement>(null);
  useBodyLock(current !== null);
  const active = current === null ? null : stories[current];
  useEffect(() => {
    if (current === null) return;
    setProgress(0);
    let start = performance.now(); let raf = 0;
    const tick = (timestamp: number) => {
      if (document.hidden) { start = timestamp - progress * 4500; raf = requestAnimationFrame(tick); return; }
      const next = Math.min(1, (timestamp - start) / 4500);
      setProgress(next);
      if (next >= 1) {
        setSeen(old => old.includes(stories[current].id) ? old : [...old, stories[current].id]);
        setCurrent(old => old === null || old === stories.length - 1 ? null : old + 1);
      } else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  // progress intentionally resets on each story, not each animation frame
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, stories]);
  useEffect(() => { if (active?.videoUrl) video.current?.play().catch(() => undefined); }, [active]);
  const go = (delta: number) => setCurrent(old => old === null ? null : old + delta < 0 ? 0 : old + delta >= stories.length ? null : old + delta);
  return <section className="moments-section layout-gutter" id="momentos">
    <Reveal className="section-heading-modern"><div><p className="section-index">01 / EN PRIMER PLANO</p><h2>Un vistazo<br/><i>a lo B3.</i></h2></div><p>Descubre la experiencia antes de elegir tu próximo antojo.</p></Reveal>
    <div className="moments-rail" role="list" aria-label="Historias interactivas">{stories.map((story, idx) => <button role="listitem" className="moment" type="button" onClick={() => setCurrent(idx)} key={story.id}><div className={`moment-ring ${seen.includes(story.id) ? 'is-seen' : ''}`}><div className={`moment-core tone-${story.tone || 'red'}`}>{story.imageUrl ? <img src={story.imageUrl} alt="" loading="lazy"/> : <BrandGlyph label={`0${idx + 1}`}/>}</div></div><span>{story.title}</span></button>)}</div>
    <AnimatePresence>{active && <motion.div className="story-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-label={`Historia: ${active.title}`}>
      <div className={`story-screen tone-${active.tone || 'red'}`}><div className="story-bars">{stories.map((story, i) => <span key={story.id}><b style={{ width: i < current! ? '100%' : i === current ? `${progress * 100}%` : '0%' }}/></span>)}</div>
        <div className="story-top"><BrandImage/><span>{active.imageUrl && demo ? 'IMAGEN REFERENCIAL · B3' : 'POLLOS B3 · HISTORIAS'}</span><button onClick={() => { setSeen(old => old.includes(active.id) ? old : [...old, active.id]); setCurrent(null); }} aria-label="Cerrar historias"><X size={23}/></button></div>
        {active.videoUrl ? <video ref={video} className="story-media" src={active.videoUrl} autoPlay muted playsInline loop/> : active.imageUrl ? <img src={active.imageUrl} className="story-media" alt=""/> : <div className="story-typography" aria-hidden="true"><div className="story-typography-ring"/><BrandImage/></div>}
        <div className="story-tap story-tap--left" onClick={() => go(-1)} role="button" tabIndex={0} aria-label="Historia anterior" onKeyDown={e => { if (e.key === 'Enter') go(-1); }}/><div className="story-tap story-tap--right" onClick={() => go(1)} role="button" tabIndex={0} aria-label="Siguiente historia" onKeyDown={e => { if (e.key === 'Enter') go(1); }}/>
        <div className="story-bottom"><p>UNA HISTORIA B3</p><h3>{active.title}</h3><span>{active.subtitle}</span><button className="b3-pill b3-pill--white" onClick={() => { const id = active.productId; setCurrent(null); if (id) onProduct(id); else navigate('/carta'); }}>{active.productId ? 'VER PRODUCTO' : 'EXPLORAR LA CARTA'} <ArrowUpRight size={16}/></button></div>
      </div></motion.div>}</AnimatePresence>
  </section>;
}

function ProductDetail({ product, close, add }: { product: B3Product; close: () => void; add: (item: CartItem, id: string) => void }) {
  const availableVariants=product.variants.filter(v=>v.available!==false&&Number.isFinite(v.price)&&v.price>=0);
  const [variant, setVariant] = useState(availableVariants[0]?.id || '');
  const addedRef=useRef(false);
  const [creams, setCreams] = useState<string[]>([]);
  const [extras, setExtras] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [warn, setWarn] = useState('');
  const [shareOptions,setShareOptions] = useState(false);
  const [shareFeedback,setShareFeedback] = useState('');
  const closeButtonRef=useRef<HTMLButtonElement>(null);
  const sheetRef=useRef<HTMLElement>(null);
  const shareUrl=new URL('/carta',window.location.origin);
  shareUrl.searchParams.set('producto',product.id);
  const shareText=`Mira ${product.name} en la Carta oficial de Pollos B3.`;
  const productLink=shareUrl.toString();
  const copyProductLink=async()=>{
    try{await navigator.clipboard.writeText(productLink);setShareFeedback('Enlace copiado. Puedes compartirlo en cualquier aplicación.');}
    catch{setShareFeedback('Copia el enlace de abajo para compartirlo.');}
  };
  const shareProduct=async()=>{
    if(typeof navigator.share==='function'){
      try{await navigator.share({title:product.name+' · Pollos B3',text:shareText,url:productLink});return;}
      catch(error){
        if(error instanceof DOMException && error.name==='AbortError')return;
      }
    }
    setShareOptions(true);
  };
  useBodyLock(true);
  useEffect(()=>{
    // Portal fuera del árbol React: impedir clics, scroll, tabulación y lectores
    // de pantalla en la Carta hasta que el cliente cierre o agregue.
    const app=document.getElementById('root');
    const focused=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(app)app.inert=true;
    closeButtonRef.current?.focus({preventScroll:true});
    const trap=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();close();return;}
      if(event.key!=='Tab'||!sheetRef.current)return;
      const controls=Array.from(sheetRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
      )).filter(el=>el.getClientRects().length>0);
      if(!controls.length){event.preventDefault();return;}
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey && (document.activeElement===first||!sheetRef.current.contains(document.activeElement))){
        event.preventDefault();last.focus();
      }else if(!event.shiftKey && (document.activeElement===last||!sheetRef.current.contains(document.activeElement))){
        event.preventDefault();first.focus();
      }
    };
    document.addEventListener('keydown',trap);
    return()=>{
      document.removeEventListener('keydown',trap);
      if(app)app.inert=false;
      if(focused?.isConnected)focused.focus({preventScroll:true});
    };
  },[close]);
  const pick = availableVariants.find(v => v.id === variant) || availableVariants[0];
  const extraItems = (product.extras || []).filter(x => x.available !== false && extras.includes(x.id));
  const sauceItems = (product.sauces || []).filter(x => x.available !== false && creams.includes(x.id));
  const unit = (pick?.price??0) + [...extraItems, ...sauceItems].reduce((sum, x) => sum + x.price, 0);
  const onCream = (id: string) => { setWarn(''); setCreams(old => old.includes(id) ? old.filter(x => x !== id) : old.length >= (product.sauceLimit ?? 3) ? (setWarn(`Puedes elegir hasta ${product.sauceLimit ?? 3} cremas.`), old) : [...old, id]); };
  const addCurrent = () => {
    if(addedRef.current||!product.available||!pick||!Number.isFinite(unit)||unit<0)return;
    addedRef.current=true;
    const options = [...sauceItems.map(x => x.label), ...extraItems.map(x => x.label)];
    add({ key: [product.id, pick.id, ...[...sauceItems,...extraItems].map(x=>x.id).sort()].join('::'), productId: product.id, name: product.name, variant: pick.label, extras: options, unit, qty }, product.id);
    if ('vibrate' in navigator) navigator.vibrate?.(15);
    close();
  };
  return createPortal(<motion.div className="b3-quantity-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="presentation">
    <motion.section ref={sheetRef} className="b3-quantity-sheet" role="dialog" aria-modal="true"
      aria-labelledby="detail-name" tabIndex={-1}
      initial={{ y: 16, opacity: .8 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 16, opacity: 0 }}
      transition={{ duration: .2, ease: [.2, .75, .2, 1] }}>
      <header className="b3-quantity-head"><span>TU PEDIDO · POLLOS B3</span><button ref={closeButtonRef} type="button" onClick={close} aria-label="Cerrar cantidad"><X size={23}/></button></header>
      <div className="b3-quantity-body">
        <div className="b3-quantity-product">
          <motion.div layoutId={`b3-image-${product.id}`} className="b3-quantity-photo">{product.videoUrl?<VisibleProductVideo url={product.videoUrl} poster={product.imageUrl} label={product.name}/>:product.imageUrl?<img src={product.imageUrl} alt="" decoding="async"/>:<span>B3</span>}</motion.div>
          <div className="b3-quantity-info">
            <h2 id="detail-name">{product.kind==='combo'||/combo|promo/i.test(product.categoryId)?product.name:(product.description?.trim()||product.name)}</h2>
            {(product.kind==='combo'||/combo|promo/i.test(product.categoryId))&&product.description?.trim()&&<p>{product.description}</p>}
            <strong>{pick?soles(unit):'No disponible'}</strong>
          </div>
        </div>
        <button type="button" className="b3-quantity-share" onClick={()=>void shareProduct()} aria-label={`Compartir ${product.name}`}><Share2 size={16}/> Compartir</button>
        {shareOptions&&<div className="b3-quantity-share-options" role="group" aria-label="Opciones para compartir el producto">
          <p>Comparte este plato por la aplicación que prefieras.</p>
          <div className="b3-quantity-share-links">
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText+' '+productLink)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a href={`https://t.me/share/url?url=${encodeURIComponent(productLink)}&text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">Telegram</a>
            <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(productLink)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
            <a href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(productLink)}`} target="_blank" rel="noopener noreferrer">X</a>
            <button type="button" onClick={()=>void copyProductLink()}>Copiar enlace</button>
          </div>
          <small>Para Instagram u otras redes, utiliza Compartir en tu celular o copia el enlace.</small>
          {shareFeedback&&<p role="status">{shareFeedback}</p>}
          <input className="b3-quantity-share-url" aria-label="Enlace del producto" readOnly value={productLink} onFocus={e=>e.currentTarget.select()}/>
        </div>}
        {availableVariants.length>1&&<fieldset className="b3-quantity-options"><legend>Presentación</legend><div className="b3-quantity-choices">{availableVariants.map(x => <button type="button" disabled={x.available === false} className={`b3-quantity-choice ${variant === x.id ? 'is-picked' : ''}`} aria-pressed={variant===x.id} key={x.id} onClick={() => { setVariant(x.id); navigator.vibrate?.(8); }}><b>{x.label}</b><span>{soles(x.price)}</span></button>)}</div></fieldset>}
        {!!product.sauces?.length && <fieldset className="b3-quantity-options"><legend>Elige tus cremas <span>HASTA {product.sauceLimit ?? 3}</span></legend><div className="b3-quantity-choices">{product.sauces.filter(x => x.available !== false).map(x => <button type="button" className={`b3-quantity-choice ${creams.includes(x.id) ? 'is-picked' : ''}`} key={x.id} onClick={() => onCream(x.id)}>{creams.includes(x.id) ? <Check size={15}/> : <Plus size={15}/>} {x.label}{x.price > 0 && ` +${soles(x.price)}`}</button>)}</div>{warn && <p className="option-warning" role="alert">{warn}</p>}</fieldset>}
        {!!product.extras?.length && <fieldset className="b3-quantity-options"><legend>¿Algo adicional? <span>OPCIONAL</span></legend><div className="b3-quantity-choices">{product.extras.filter(x => x.available !== false).map(x => <button type="button" className={`b3-quantity-choice ${extras.includes(x.id) ? 'is-picked' : ''}`} key={x.id} onClick={() => setExtras(old => old.includes(x.id) ? old.filter(v => v !== x.id) : [...old, x.id])}>{extras.includes(x.id) ? <Check size={15}/> : <Plus size={15}/>} {x.label} +{soles(x.price)}</button>)}</div></fieldset>}
      </div>
      <footer className="b3-quantity-footer">
        <div className="b3-quantity-row"><span>Cantidad</span><div className="b3-quantity-stepper"><button type="button" disabled={qty<=1} onClick={()=>setQty(q=>Math.max(1,q-1))} aria-label="Disminuir cantidad"><Minus size={20}/></button><output aria-live="polite">{qty}</output><button type="button" disabled={qty>=99} onClick={()=>setQty(q=>Math.min(99,q+1))} aria-label="Aumentar cantidad"><Plus size={20}/></button></div></div>
        <button type="button" className="b3-quantity-confirm detail-add" disabled={!product.available||!pick} onClick={addCurrent}><span>Agregar al pedido</span><strong aria-live="polite">{soles(unit*qty)}</strong></button>
      </footer>
    </motion.section>
  </motion.div>,document.body);
}

const questions = [
  { text: '¿Cuánta hambre tienes?', answers: ['Poca', 'Normal', 'Mucha'] },
  { text: '¿Te gusta el picante?', answers: ['Nada', 'Un poco', 'Mucho'] },
  { text: '¿Para cuántos es?', answers: ['Solo yo', 'Somos 2', '3 o más'] },
];
function Recommender({ products, open }: { products: B3Product[]; open: (p: B3Product) => void }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const reset = () => { setStep(0); setAnswers([]); };
  const done = step === 3;
  const candidates = useMemo(() => {
    const pp = products.filter(p => p.available);
    const kindPriority = answers[2] === '3 o más' ? ['combo','pollo','bebida'] : answers[2] === 'Somos 2' ? ['pollo','combo','otro'] : ['pollo','otro','bebida'];
    return pp.sort((a,b) => (kindPriority.indexOf(a.kind) < 0 ? 99 : kindPriority.indexOf(a.kind)) - (kindPriority.indexOf(b.kind) < 0 ? 99 : kindPriority.indexOf(b.kind))).slice(0, 3);
  }, [products, answers]);
  return <section className="quiz-modern layout-gutter" id="antojo"><div className="quiz-aside"><Reveal><p className="section-index section-index--light">03 / ALGO SOLO PARA TI</p><h2>¿Qué se<br/><i>te antoja?</i></h2><p>Tres preguntas. Un camino más corto hacia lo que te provoca.</p><span className="quiz-decor">03 <span/> 01</span></Reveal></div><div className="quiz-interface"><div className="quiz-upper"><span>RECOMENDADOR B3</span><span>0{Math.min(step + 1,3)} / 03</span></div><div className="quiz-rule">{questions.map((q, i) => <span className={i <= step ? 'on' : ''} key={q.text}/>)}</div>
    <AnimatePresence mode="wait">{!done ? <motion.div key={step} {...panelIn} className="quiz-question"><span className="quiz-question-count">PREGUNTA 0{step + 1}</span><h3>{questions[step].text}</h3><div className="quiz-options">{questions[step].answers.map((answer, i) => <button key={answer} onClick={() => { setAnswers(old => [...old.slice(0,step), answer]); setStep(step + 1); }}><span>0{i+1}</span><b>{answer}</b><ArrowUpRight size={18}/></button>)}</div>{step > 0 && <button className="quiz-back-modern" onClick={() => setStep(s => s - 1)}><ArrowLeft size={16}/> Volver</button>}</motion.div> : <motion.div key="results" {...panelIn} className="quiz-results"><p className="quiz-question-count">PENSAMOS EN TU ANTOJO</p><h3>Algo que va contigo.</h3>{candidates.length ? <div className="quiz-suggestions">{candidates.map((p,i) => <button key={p.id} onClick={() => open(p)} style={{ animationDelay: `${i*.1}s` }}><span>0{i+1}</span><strong>{p.name}</strong><b>{soles(p.variants[0].price)}</b><ArrowUpRight size={18}/></button>)}</div> : <p className="quiz-empty">Conectaremos tus respuestas con los productos realmente disponibles desde administración.</p>}<button className="quiz-back-modern" onClick={reset}><RotateCcw size={16}/> Volver a empezar</button></motion.div>}</AnimatePresence>
  </div></section>;
}

function ComboBuilder({ data, add }: { data: B3Catalog | null; add: (item: CartItem, id: string) => void }) {
  const [step, setStep] = useState(0);
  const [chosen, setChosen] = useState<(string | null)[]>([null,null,null]);
  const pool = data?.products.filter(x => x.available) || [];
  const stages = [pool.filter(x => x.kind === 'pollo' || x.kind === 'otro' || x.kind === 'combo'), pool.filter(x => x.kind === 'bebida'), pool.filter(x => x.kind === 'postre')];
  const pick = (id: string | null) => { setChosen(old => old.map((s,i) => i === step ? id : s)); if (step < 2) setStep(step + 1); };
  const selected = chosen.map(id => pool.find(p => p.id === id) || null);
  const price = selected.reduce((sum,p) => sum + (p?.variants[0]?.price || 0), 0);
  const discount = selected[0] && selected[1] ? (selected[2] ? data?.comboDiscounts?.withDessert : data?.comboDiscounts?.plateDrink) || 0 : 0;
  const total = Math.round(price * (1 - discount / 100) * 100)/100;
  const createCombo = () => {
    if (!selected[0] || !selected[1]) return;
    const entries = selected.filter((p): p is B3Product => p !== null);
    add({ key: `combo-${chosen.join('-')}`, productId: 'combo', name: 'Combo a tu manera', variant: entries.map(e => e.name).join(' + '), unit: total, extras: [], qty: 1, isCombo: true }, 'combo');
    setStep(0); setChosen([null,null,null]);
  };
  return <section className="combo-modern layout-gutter" id="combos"><Reveal className="section-heading-modern"><div><p className="section-index">04 / HECHO A TU GUSTO</p><h2>Tu combo.<br/><i>Tus reglas.</i></h2></div><p>Elige un plato, acompáñalo y termina como más te provoque.</p></Reveal><div className="combo-board"><div className="combo-board-side"><span className="board-eyebrow">LA EXPERIENCIA B3</span><span className="board-display">01<span>/</span>03</span><div className="board-circle"><Flame size={73} strokeWidth={.75}/></div><p>Una elección que se arma paso a paso.</p></div><div className="combo-board-main"><div className="combo-progress-modern">{['TU PLATO','TU BEBIDA','TU TOQUE FINAL'].map((item,i) => <button key={item} className={step===i ? 'is-current' : chosen[i] ? 'is-complete' : ''} onClick={() => setStep(i)}><span>{chosen[i] ? <Check size={13}/> : `0${i+1}`}</span>{item}</button>)}</div><AnimatePresence mode="wait"><motion.div key={step} {...panelIn} className="combo-stage"><p className="section-index">PASO 0{step + 1} / 03</p><h3>{['Empieza con lo que más te gusta.','¿Con qué lo acompañamos?','Un final a tu manera.'][step]}</h3><div className="combo-choice-list">{stages[step].length ? stages[step].map(p => <button key={p.id} className={chosen[step] === p.id ? 'chosen' : ''} onClick={() => pick(p.id)}><span className="combo-choice-icon"><BrandGlyph/></span><span className="combo-choice-content"><b>{p.name}</b><small>Desde {soles(p.variants[0].price)}</small></span><ArrowRight size={19}/></button>) : <div className="combo-choice-empty">Las opciones para este paso aparecerán cuando se conecte el catálogo autorizado.</div>}{step===2 && <button className="combo-choice-skip" onClick={() => pick(null)}>Continuar sin postre <ArrowRight size={16}/></button>}</div></motion.div></AnimatePresence><div className="combo-board-bottom"><button className="text-inline-button" disabled={step===0} onClick={() => setStep(s=>Math.max(0,s-1))}><ArrowLeft size={16}/> Anterior</button><div className="combo-price-block"><span>{discount ? `AHORRAS ${soles(price-total)}` : 'PRECIO DEL COMBO'}</span><strong>{soles(total)}</strong></div><button className="b3-pill b3-pill--dark" disabled={!selected[0] || !selected[1]} onClick={createCombo}>AGREGAR COMBO <Plus size={16}/></button></div></div></div></section>;
}

function LocationPicker({ data, close, set }: { data: B3Catalog | null; close: () => void; set: (delivery: Delivery) => void }) {
  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState('');
  const [storeId, setStoreId] = useState('');
  const [coords, setCoords] = useState<Delivery['coords']>();
  const [error, setError] = useState('');
  const [locating, setLocating] = useState(false);
  useBodyLock(true);
  const getLocation = () => {
    if (!navigator.geolocation) { setError('Tu navegador no permite obtener la ubicación. Ingresa la dirección.'); return; }
    setLocating(true); setError('');
    navigator.geolocation.getCurrentPosition(pos => { setLocating(false); setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }); setError('Ubicación aproximada detectada. Completa y confirma la dirección de entrega.'); }, () => { setLocating(false); setError('No pudimos obtener tu ubicación. Ingresa tu dirección manualmente.'); }, { timeout: 11000, enableHighAccuracy: true, maximumAge: 60000 });
  };
  return <div className="b3-overlay" role="presentation" onMouseDown={close}><section className="selector-modal" role="dialog" aria-modal="true" aria-labelledby="location-title" onMouseDown={e=>e.stopPropagation()}><button className="floating-close" onClick={close} aria-label="Cerrar"><X/></button><span className="section-index">ELIGE TU EXPERIENCIA</span><h2 id="location-title">¿Cómo quieres<br/><i>disfrutar B3?</i></h2><div className="delivery-toggle"><button className={mode==='delivery'?'selected':''} onClick={()=>setMode('delivery')}><Truck size={24}/><b>Delivery</b><span>Te lo llevamos</span></button><button className={mode==='pickup'?'selected':''} onClick={()=>setMode('pickup')}><Store size={24}/><b>Recojo</b><span>Tú eliges dónde</span></button></div>
  {mode==='delivery' ? <div className="location-form"><label>Tu dirección de entrega<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Calle, número y referencia"/></label><button className="text-inline-button" onClick={getLocation} disabled={locating}><Navigation size={17}/>{locating?'Obteniendo ubicación…':'Usar ubicación actual'}</button>{error && <p className="form-note" role="status">{error}</p>}{coords && <small>Coordenadas aproximadas obtenidas. El punto debe validarse antes de calcular cobertura.</small>}</div> : <div className="location-form"><label>Elige un local<select value={storeId} onChange={e=>setStoreId(e.target.value)}><option value="">Seleccionar sede</option>{(data?.stores || []).filter(x=>x.available!==false && x.pickupEnabled!==false).map(s=><option key={s.id} value={s.id}>{s.name} — {s.address}</option>)}</select></label>{!data?.stores?.length && <p className="form-note">Los locales se mostrarán al conectar administración.</p>}</div>}
  <button className="b3-pill b3-pill--red location-confirm" disabled={mode==='delivery'?address.trim().length<5:!storeId} onClick={()=>{set({mode,address:address.trim(),storeId,coords}); close();}}>GUARDAR PREFERENCIA <ArrowRight size={17}/></button><p className="location-legal">La cobertura, la disponibilidad y el costo de entrega se verificarán en el servidor antes de aceptar un pedido.</p></section></div>;
}

function CartDrawer({ cart, total, setQty, close, openDelivery }: { cart: CartItem[]; total: number; setQty: (id:string,q:number)=>void; close: ()=>void; openDelivery: ()=>void }) {
  useBodyLock(true);
  return <div className="drawer-backdrop" role="presentation" onMouseDown={close}><motion.aside className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" initial={{ x:'100%' }} animate={{ x:0 }} exit={{ x:'100%' }} transition={{ type:'tween', duration:.35 }} onMouseDown={e=>e.stopPropagation()}><div className="drawer-heading"><div><p className="section-index">TU ELECCIÓN</p><h2 id="cart-title">Tu pedido<span>.</span></h2></div><button className="round-control" onClick={close} aria-label="Cerrar carrito"><X size={22}/></button></div><div className="cart-items">{cart.length ? cart.map(item=><div className="cart-entry" key={item.key}><div className="cart-entry-image"><BrandGlyph/></div><div className="cart-entry-description"><b>{item.name}</b><span>{item.variant}</span>{!!item.extras.length&&<small>{item.extras.join(' · ')}</small>}<div className="cart-entry-qty"><button onClick={()=>setQty(item.key,item.qty-1)} aria-label={`Restar ${item.name}`}><Minus size={14}/></button><b>{item.qty}</b><button onClick={()=>setQty(item.key,item.qty+1)} aria-label={`Sumar ${item.name}`}><Plus size={14}/></button></div></div><strong>{soles(item.qty*item.unit)}</strong></div>) : <div className="cart-empty"><ShoppingBag size={38} strokeWidth={1}/><h3>Tu próximo antojo empieza aquí.</h3><p>Explora la carta para elegir tus favoritos.</p><button className="b3-pill b3-pill--dark" onClick={()=>{close();navigate('/carta');}}>VER LA CARTA <ArrowRight size={17}/></button></div>}</div><div className="drawer-foot"><div className="cart-total"><span>Subtotal</span><strong>{soles(total)}</strong></div><p>El costo de delivery y la disponibilidad se validarán antes de confirmar la compra.</p><button className="b3-pill b3-pill--red cart-checkout" disabled={!cart.length} onClick={()=>{close();openDelivery();}}>CONTINUAR MI PEDIDO <ArrowRight size={17}/></button></div></motion.aside></div>;
}

function TuVersoChat({ open, setOpen }: { open:boolean; setOpen:(v:boolean)=>void }) {
  const widget = import.meta.env.VITE_TUVERSO_WEB_EMBED_URL as string | undefined;
  const accepted = (()=>{ if(!widget) return ''; try {const url = new URL(widget); return url.protocol === 'https:' ? url.toString() : '';}catch{return '';} })();
  return <><button className={`chat-fab ${open ? 'chat-fab--open' : ''}`} type="button" aria-label={open?'Cerrar atención web':'Abrir chat de atención'} onClick={()=>setOpen(!open)}>{open?<X size={22}/>:<MessageCircle size={24}/>}<span>{open?'CERRAR':'¿TE AYUDAMOS?'}</span></button><AnimatePresence>{open&&<motion.section className="chat-window" role="dialog" aria-label="Atención web TU VERSO" initial={{opacity:0,y:20,scale:.97}} animate={{opacity:1,y:0,scale:1}} exit={{opacity:0,y:10,scale:.98}}><header><BrandImage/><div><strong>ATENCIÓN POLLOS B3</strong><span>Canal WEB · TU VERSO</span></div><button onClick={()=>setOpen(false)} aria-label="Cerrar chat"><X size={19}/></button></header>{accepted ? <iframe src={accepted} title="Chat web Pollos B3 operado en TU VERSO" referrerPolicy="strict-origin-when-cross-origin" allow="clipboard-write"/> : <div className="chat-not-ready"><MessageCircle size={42} strokeWidth={1}/><h3>Estamos preparando este espacio para ti.</h3><p>Aquí podrás conversar sin salir de la web con el equipo de Pollos B3 mediante TU VERSO.</p><span>CANAL WEB · INTEGRACIÓN PENDIENTE</span></div>}</motion.section>}</AnimatePresence></>;
}

function Locations({ data, openDelivery }: { data: B3Catalog | null; openDelivery: ()=>void }) {
  return <section className="locations-modern layout-gutter" id="locales"><Reveal className="section-heading-modern"><div><p className="section-index">05 / SIEMPRE CERCA</p><h2>Nos vemos<br/><i>en B3.</i></h2></div><p>Elige dónde recoger o consulta la disponibilidad de entrega para tu dirección.</p></Reveal><div className="locations-grid-modern"><div className="locations-graphic"><div className="locations-map-lines"/><span>POLLOS B3</span><MapPin size={62} strokeWidth={.9}/><small>SANTA ANITA · LIMA</small></div><div className="locations-list">{data?.stores?.length ? data.stores.map(s=><div key={s.id} className="location-row"><span><MapPin size={18}/></span><div><b>{s.name}</b><p>{s.address}</p><small>{s.hoursLabel || 'Consultar horario'} {s.open !== undefined ? ` · ${s.open?'Abierto':'Cerrado'}` : ''}</small></div><button onClick={openDelivery} aria-label={`Elegir ${s.name}`}><ArrowUpRight size={20}/></button></div>) : <div className="locations-not-ready"><span className="section-index">LOCALES Y HORARIOS</span><h3>Elige cómo pedir. Nosotros te guiamos.</h3><p>Los locales y horarios verificados aparecerán aquí desde el mismo administrador que utiliza la aplicación móvil.</p><button className="b3-pill b3-pill--dark" onClick={openDelivery}>SELECCIONAR MODALIDAD <ArrowRight size={17}/></button></div>}</div></div></section>;
}

function NoticeDialog({ notice, close }: { notice: {title:string;text:string}; close:()=>void }) { useBodyLock(true); return <div className="b3-overlay" role="presentation" onMouseDown={close}><section role="dialog" aria-modal="true" aria-labelledby="notice-title" className="notice-modal" onMouseDown={e=>e.stopPropagation()}><button className="floating-close" onClick={close} aria-label="Cerrar"><X size={20}/></button><span className="notice-mark"><CheckCircle2 size={28}/></span><p className="section-index">INFORMACIÓN IMPORTANTE</p><h2 id="notice-title">{notice.title}</h2><p>{notice.text}</p><button className="b3-pill b3-pill--dark" onClick={close}>ENTENDIDO <ArrowRight size={16}/></button></section></div>; }

function Footer({ openChat, notice }: { openChat:()=>void; notice:(title:string,text:string)=>void }) {
  return <footer className="footer-modern"><div className="footer-top-modern"><div><BrandImage className="footer-logo"/><p>La pollería más viral de Santa Anita.</p><span>SANTA ANITA · LIMA, PERÚ</span></div><div><b>EXPLORA</b><SiteLink to="/">Inicio</SiteLink><SiteLink to="/carta">Carta</SiteLink><SiteLink to="/combos">Combos</SiteLink><SiteLink to="/locales">Locales</SiteLink></div><div><b>CONVERSEMOS</b><button onClick={openChat}>Chat web <ArrowUpRight size={14}/></button>{([['Instagram',import.meta.env.VITE_B3_INSTAGRAM_URL],['TikTok',import.meta.env.VITE_B3_TIKTOK_URL],['Facebook',import.meta.env.VITE_B3_FACEBOOK_URL]] as Array<[string,string|undefined]>).filter(([,u]) => { try {return !!u && new URL(u).protocol === 'https:';}catch{return false;} }).map(([name,url]) => <a key={name} href={url} target="_blank" rel="noopener noreferrer">{name} <ArrowUpRight size={14}/></a>)}</div><div className="footer-big-b3">B3</div></div><div className="footer-bottom-modern"><span>© {new Date().getFullYear()} POLLOS B3</span><span>EXPERIENCIA DIGITAL POR INTEGRA B2G</span><button onClick={()=>notice('Información legal','Las políticas, términos y el Libro de Reclamaciones deben vincularse a sus documentos oficiales antes del lanzamiento.')}>PRIVACIDAD · TÉRMINOS · LIBRO DE RECLAMACIONES</button></div></footer>;
}

export default function Home() {
  const { data, demo, error } = usePublicStore();
  const route = useRoute();
  const reducedAnimations = useReducedMotion();
  const publishedIds = useMemo(
    () => data?.revision === undefined ? null : new Set(data.products.map(p => p.id)),
    [data?.revision, data?.products],
  );
  const { cart, add, setQty, total, count } = usePersistentCart(publishedIds);
  const [intro, setIntro] = useState(() => { try { return !reduceMotion() && ((B3_CARTA_PILOT && !/^\/pedidos\/?$/.test(window.location.pathname)) || (!B3_CARTA_PILOT && window.location.pathname === '/' && !sessionStorage.getItem('b3-intro-seen'))); } catch { return !reduceMotion(); } });
  const [openProduct, setOpenProduct] = useState<B3Product | null>(null);
  const [recommendedProduct,setRecommendedProduct]=useState<B3Product|null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [query, setQuery] = useState('');
  const [delivery, setDelivery] = useState<Delivery>({mode:'delivery',address:'',storeId:''});
  const [cartBounce, setCartBounce] = useState(false);
  const [cartArrival, setCartArrival] = useState(0);
  const activeEnvelopeFlights = useRef<Animation[]>([]);
  const [toast, setToast] = useState('');
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const doneIntro = () => { setIntro(false); if (!B3_CARTA_PILOT) try { sessionStorage.setItem('b3-intro-seen','1'); } catch {} };
  // Carta: un sobre B3 viaja desde Agregar hasta el subtotal; después aparece el vapor.
  // La tienda y el carrito se actualizan inmediatamente; el efecto solo es visual.
  useEffect(() => () => {
    activeEnvelopeFlights.current.forEach(animation => animation.cancel());
    activeEnvelopeFlights.current = [];
  }, []);
  const flyToCart = (productId: string) => {
    if (route === '/carta') {
      if (reduceMotion()) { setCartArrival(sequence => sequence + 1); return; }
      const source = document.querySelector<HTMLElement>('.detail-add')
        || document.querySelector<HTMLElement>('.b3-quantity-photo');
      const panel = document.querySelector<HTMLElement>('.b3-ci-shell');
      const footer = document.querySelector<HTMLElement>('.b3-ci-buybar');
      const start = source?.getBoundingClientRect();
      const footprint = panel?.getBoundingClientRect();
      const end = footer?.getBoundingClientRect();
      // El primer producto hace aparecer la barra después del clic. Usar su
      // posición prevista para que el sobre también llegue en el primer pedido.
      const frameWidth = Math.min(624, window.innerWidth - 24);
      const frameLeft = footprint ? footprint.left + (footprint.width - frameWidth) / 2 : (window.innerWidth - frameWidth) / 2;
      const targetX = end ? end.right - 84 : frameLeft + frameWidth - 84;
      const targetY = end ? end.top + end.height / 2 : window.innerHeight - Math.max(14, 0) - 30;
      const fromX = start ? start.left + start.width / 2 : window.innerWidth / 2;
      const fromY = start ? start.top + start.height / 2 : window.innerHeight / 2;
      const envelope = document.createElement('span');
      envelope.className = 'b3-order-envelope';
      envelope.setAttribute('aria-hidden', 'true');
      const fold = document.createElement('i');
      fold.className = 'b3-order-envelope__fold';
      const seal = document.createElement('i');
      seal.className = 'b3-order-envelope__seal';
      seal.textContent = 'B3';
      envelope.append(fold, seal);
      document.body.appendChild(envelope);
      const x = (fromX + targetX) / 2;
      const arcY = Math.min(fromY, targetY) - 72;
      const position = (left: number, top: number, rotation: number, scale: number) =>
        `translate3d(${left - 22}px,${top - 18}px,0) rotate(${rotation}deg) scale(${scale})`;
      const animation = envelope.animate([
        { transform: position(fromX, fromY, -10, .55), opacity: 0, offset: 0 },
        { transform: position(fromX, fromY - 22, -4, 1), opacity: 1, offset: .16 },
        { transform: position(x, arcY, 9, .94), opacity: 1, offset: .56 },
        { transform: position(targetX, targetY - 22, 16, .64), opacity: 1, offset: .86 },
        { transform: position(targetX, targetY, 0, .12), opacity: 0, offset: 1 },
      ], { duration: 930, easing: 'cubic-bezier(.22,.75,.22,1)', fill: 'forwards' });
      activeEnvelopeFlights.current.push(animation);
      const cleanup = () => {
        envelope.remove();
        activeEnvelopeFlights.current = activeEnvelopeFlights.current.filter(current => current !== animation);
      };
      animation.onfinish = () => { cleanup(); setCartArrival(sequence => sequence + 1); };
      animation.oncancel = cleanup;
      return;
    }
    if (reduceMotion()) return;
    const source = document.querySelector(`[data-product-id="${productId}"]`) || document.querySelector('.b3-quantity-photo');
    const target = (B3_CARTA_PILOT ? document.querySelector('.b3-ci-cart') : null) || document.querySelector('.header-cart') || document.querySelector('.cart-floating-modern');
    if (!target) return;
    const a = source?.getBoundingClientRect() || {left:innerWidth/2,top:innerHeight/2,width:0,height:0};
    const b = target.getBoundingClientRect();
    const circle = document.createElement('div'); circle.className = 'cart-flying-dot';
    const image = data?.products.find(p => p.id === productId)?.imageUrl;
    if (image) { circle.style.backgroundImage = `url("${image.replace(/["\\]/g, '')}")`; circle.style.backgroundSize = 'cover'; circle.style.backgroundPosition = 'center'; }
    else circle.textContent='B3';
    document.body.appendChild(circle);
    const sx=a.left+a.width/2-21, sy=a.top+a.height/2-21, ex=b.left+b.width/2-21, ey=b.top+b.height/2-21;
    const animation = circle.animate([{ transform:`translate(${sx}px,${sy}px) scale(1)`,opacity:1 },{transform:`translate(${(sx+ex)/2}px,${Math.min(sy,ey)-110}px) scale(.72)`,opacity:1,offset:.55},{transform:`translate(${ex}px,${ey}px) scale(.15)`,opacity:.6}],{duration:680,easing:'cubic-bezier(.21,.68,.16,1)',fill:'forwards'});
    animation.onfinish=()=>circle.remove(); animation.oncancel=()=>circle.remove();
  };
  const quickAdd = (product:B3Product,quantity=1) => {
    const variants=product.variants.filter(v=>v.available!==false);
    if(!product.available)return;
    if(variants.length!==1||product.sauces?.some(x=>x.available!==false)||product.extras?.some(x=>x.available!==false)){setOpenProduct(product);return;}
    const variant=variants[0];
    addToCart({key:[product.id,variant.id].join('::'),productId:product.id,
      name:product.name,variant:variant.label,unit:variant.price,extras:[],qty:Math.min(99,Math.max(1,quantity))},product.id);
  };
  const addRecommended=(product:B3Product)=>{
    // One published presentation can be added immediately; if several variants
    // exist, retain the established selector/price validation, never guess.
    setRecommendedProduct(null);
    const options=product.variants.filter(v=>v.available!==false);
    if(product.available && options.length===1){
      quickAdd(product);
    }else if(product.available&&options.length>1){
      setOpenProduct(product);
    }
  };
  const addToCart = (item: CartItem, id: string) => {
    add(item);
    flyToCart(id);
    if (route === '/carta') {
      // No tapar la barra móvil con el antiguo toast: el sobre y el vapor confirman la operación.
      setToast('');
      return;
    }
    setCartBounce(true);
    setToast('Agregado a tu pedido');
    if(toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => { setToast(''); setCartBounce(false); }, 2300);
  };
  const notify = (title:string,text:string) => setNotice({title,text});
  const onNavigate = () => { setMobileMenu(false); setCartOpen(false); };
  useEffect(() => { document.title = `${route === '/404' ? 'No encontrada' : pageTitles[route]} | Pollos B3 · Santa Anita`; }, [route]);
  // Compartir un producto crea una URL que vuelve a abrir exactamente su ficha
  // después de cargar el catálogo oficial; nunca se recrea un precio de la URL.
  useEffect(()=>{
    if(route!=='/carta'||!data?.products.length)return;
    const id=new URLSearchParams(window.location.search).get('producto');
    if(!id)return;
    const found=data.products.find(p=>p.id===id && p.available);
    if(found)setOpenProduct(previous=>previous?.id===id?previous:found);
  },[route,data?.products]);
  const closeProduct=useCallback(()=>{
    setOpenProduct(null);
    const url=new URL(window.location.href);
    if(url.searchParams.has('producto')){
      url.searchParams.delete('producto');
      window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
    }
  },[]);
  const openById = (id: string) => { const product=data?.products.find(p=>p.id===id); if(product) setOpenProduct(product); else navigate('/carta'); };
  const openCart = () => setCartOpen(true);
  useEffect(() => { if(!toastTimer.current)return;return()=>{if(toastTimer.current)clearTimeout(toastTimer.current);}; },[]);
  return <LayoutGroup id="b3-shared-products"><div className={`b3-website${route === '/carta' ? ' b3-website--menu' : ''}`}>
    <AnimatePresence>{intro&&route!=='/pedidos'&&(B3_CARTA_PILOT || route==='/')&&<Intro onDone={doneIntro} pilot={B3_CARTA_PILOT}/>}</AnimatePresence>
    <div className="microstrip"><span>POLLOS B3 · SANTA ANITA</span><span>LA POLLERÍA MÁS VIRAL DE SANTA ANITA <Flame size={13}/></span></div>
    <header className="b3-header"><SiteLink to="/" onClick={onNavigate} aria-label="Pollos B3, inicio"><BrandImage className="header-brand"/></SiteLink>
      <nav className="header-navigation" aria-label="Navegación principal">
        {([['/','Inicio'],['/carta','La carta'],['/combos','Arma tu combo'],['/promociones','Promociones'],['/locales','Locales'],['/nosotros','Nosotros']] as const).map(([href,label]) => <SiteLink key={href} to={href} onClick={onNavigate} aria-current={route===href?'page':undefined}>{label}</SiteLink>)}
      </nav>
      <div className="header-utilities"><button className="header-address" onClick={()=>setLocationOpen(true)}><MapPin size={17}/><span><small>{delivery.mode==='delivery'?'ENVIAR A':'RECOJO EN'}</small>{delivery.mode==='delivery'?(delivery.address||'Elige tu ubicación'):(data?.stores.find(s=>s.id===delivery.storeId)?.name||'Seleccionar local')}</span><ChevronDown size={15}/></button>
        <button className="header-cart" onClick={openCart} aria-label={`Ver carrito, ${count} productos`}><ShoppingBag size={21}/><span>{count}</span></button>
        <button className="header-menu" onClick={()=>setMobileMenu(s=>!s)} aria-label={mobileMenu?'Cerrar menú':'Abrir menú'} aria-expanded={mobileMenu}><Menu size={24}/></button>
      </div></header>
    {mobileMenu&&<nav className="header-mobile-popover" aria-label="Menú adicional">{([['/','Inicio'],['/carta','La carta'],['/combos','Arma tu combo'],['/promociones','Promociones'],['/locales','Locales'],['/pedidos','Pedidos'],['/mi-cuenta','Mi cuenta'],['/nosotros','Nosotros'],['/ayuda','Ayuda']] as const).map(([href,label])=><SiteLink key={href} to={href} onClick={onNavigate}>{label} <ArrowUpRight size={17}/></SiteLink>)}<button onClick={()=>{setMobileMenu(false);setLocationOpen(true);}}>Elegir modalidad <MapPin size={17}/></button></nav>}
    {demo&&<div className="design-preview-banner"><Sparkles size={15}/> VISTA DE DISEÑO — CATÁLOGO Y PRECIOS DE MUESTRA. SIN PEDIDOS REALES.</div>}
    <AnimatePresence mode="wait" initial={false}><motion.main id="main-content" key={route} initial={reducedAnimations ? false : {opacity:0,y:10}} animate={{opacity:1,y:0}} exit={reducedAnimations ? undefined : {opacity:0,y:-6}} transition={{duration:reducedAnimations?0:.2}}>
      {route==='/' && <>
        <Hero onOrder={()=>setLocationOpen(true)} preview={demo}/>
        <div className="marquee-band" aria-label="Experiencia Pollos B3"><div>EL SABOR NOS REÚNE <span>✳</span> HAZLO A TU MANERA <span>✳</span> EL SABOR NOS REÚNE <span>✳</span> HAZLO A TU MANERA <span>✳</span></div></div>
        <Stories stories={(data?.stories.length?data.stories:editorialStories)} onProduct={openById} demo={demo}/>
        <FeaturedIntro products={data?.products||[]} onOpen={openById}/>
        <div className="midpoint-banner"><span>NO ES SOLO ELEGIR.</span><strong>ES VIVIR LA EXPERIENCIA.</strong><BrandGlyph label="B3"/></div>
        <Recommender products={data?.products || []} open={setOpenProduct}/>
        <HomePathways onChat={()=>setChatOpen(true)}/>
        <section className="support-modern layout-gutter" id="atencion"><div className="support-orbital"><MessageCircle size={88} strokeWidth={.7}/></div><div><p className="section-index section-index--light">TU VERSO / ATENCIÓN</p><h2>Hablemos.<br/><i>Sin salir de aquí.</i></h2><p>Un espacio de atención dentro de Pollos B3, preparado para el canal WEB de TU VERSO.</p><button className="b3-pill b3-pill--white" onClick={()=>setChatOpen(true)}>ABRIR ATENCIÓN WEB <ArrowUpRight size={18}/></button></div><span className="support-side-label">TU VERSO · BY INTEGRA B2G</span></section>
      </>}
      {route==='/carta'&& <CartaInmersiva data={data} demo={demo} error={error} onOpen={setOpenProduct} onRecommendedOpen={setRecommendedProduct} onQuickAdd={quickAdd} cart={cart} total={total} cartArrival={cartArrival} setQty={setQty} delivery={delivery} setDelivery={setDelivery} query={query} setQuery={setQuery}/>}
      {route==='/combos'&& <><CommercialHero eyebrow="EXPERIENCIA / COMBOS" heading="Tu combo." highlight="Tus reglas." description="Una experiencia interactiva de tres pasos para elegir algo a tu medida. Las opciones y descuentos dependen de la carta oficial."/><ComboBuilder data={data} add={addToCart}/></>}
      {route==='/locales'&& <><CommercialHero eyebrow="SANTA ANITA / LOCALES" heading="Cerca de ti." highlight="A lo B3." description="Selecciona dónde recoger o introduce tu dirección de entrega. La cobertura y disponibilidad se validarán desde administración."><button className="commercial-button commercial-button--light" onClick={()=>setLocationOpen(true)}>ELEGIR MODALIDAD <ArrowRight size={17}/></button></CommercialHero><Locations data={data} openDelivery={()=>setLocationOpen(true)}/></>}
      {route==='/promociones'&&<PromotionsPage/>}
      {route==='/carrito'&&<CartPage cart={cart} total={total} setQty={setQty} onCheckout={()=>navigate('/checkout')} demo={demo}/>}
      {route==='/checkout'&&<CheckoutPage cart={cart} total={total} data={data} delivery={delivery} onChooseLocation={()=>setLocationOpen(true)} demo={demo}/>}
      {route==='/pedidos'&&<OrdersPage onChat={()=>setChatOpen(true)}/>}
      {route==='/mi-cuenta'&&<AccountPage onChat={()=>setChatOpen(true)}/>}
      {route==='/nosotros'&&<AboutPage/>}
      {route==='/ayuda'&&<HelpPage onChat={()=>setChatOpen(true)}/>}
      {route==='/404'&&<NotFoundPage/>}
    </motion.main></AnimatePresence>
    <Footer openChat={()=>setChatOpen(true)} notice={notify}/>
    <button className={`cart-floating-modern ${count?'has-items':''} ${cartBounce?'is-bouncing':''}`} onClick={openCart} aria-label={`Ver carrito: ${count} productos, ${soles(total)}`}><ShoppingBag size={19}/><span>VER CARRITO</span><b>{count}</b>{count>0&&<strong>{soles(total)}</strong>}</button>
    <TuVersoChat open={chatOpen} setOpen={setChatOpen}/>
    <nav className="bottom-nav-modern" aria-label="Navegación móvil">
      {([['/','Inicio',Flame],['/carta','Carta',UtensilsCrossed],['/pedidos','Pedidos',ShoppingBag],['/mi-cuenta','Mi cuenta',UserRound]] as const).map(([href,label,Icon])=><SiteLink key={href} to={href} onClick={onNavigate} aria-current={route===href?'page':undefined}><Icon size={19}/><span>{label}</span></SiteLink>)}
    </nav>
    <AnimatePresence>{recommendedProduct&&<RecommendedComboModal key={recommendedProduct.id}
      product={recommendedProduct} onClose={()=>setRecommendedProduct(null)} onAdd={addRecommended}/>}</AnimatePresence>
    <AnimatePresence>{openProduct&&<ProductDetail key={openProduct.id} product={openProduct} close={closeProduct} add={addToCart}/>}</AnimatePresence>
    <AnimatePresence>{cartOpen&&<CartDrawer cart={cart} total={total} setQty={setQty} close={()=>setCartOpen(false)} openDelivery={()=>{setCartOpen(false);navigate('/checkout');}}/>}</AnimatePresence>
    {locationOpen&&<LocationPicker data={data} close={()=>setLocationOpen(false)} set={setDelivery}/>}
    {notice&&<NoticeDialog notice={notice} close={()=>setNotice(null)}/>}
    <AnimatePresence>{toast&&<motion.div role="status" className="b3-toast" initial={{opacity:0,y:16}} animate={{opacity:1,y:0}} exit={{opacity:0,y:10}}><CheckCircle2 size={18}/>{toast}</motion.div>}</AnimatePresence>
  </div></LayoutGroup>;
}
