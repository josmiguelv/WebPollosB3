import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowLeft, ArrowUp, Check, ChevronDown, Clapperboard, List, Plus, Search, ShoppingBag, ClipboardList, Info, X } from 'lucide-react';
import type { B3Catalog, B3Product } from '@/lib/storefront/catalog';
import type { CartItem, Delivery } from './Home';
import { B3_CARTA_PILOT } from '@/lib/navigation';
import { CartaCompra } from './CartaCompra';
import { OrdersTrackingPopup } from './OrdersTrackingPopup';
import { readCheckoutSession, listWebOrders, isTrackableWebOrder, WEB_ORDERS_CHANGED, pollImmediateWebOrder, flushRejectedWebOrderCloses } from '@/lib/storefront/web-commerce-client';
import { pollWebReservation } from '@/lib/storefront/web-reservations-client';
import { soles } from '@/lib/storefront/catalog';
import { SiteLink } from '@/lib/navigation';
import './carta-inmersiva.css';
import { B3BusinessInfo } from './B3BusinessInfo';

type Props = {
  data: B3Catalog | null;
  demo: boolean;
  error: string;
  onOpen: (product: B3Product) => void;
  onRecommendedOpen: (product: B3Product) => void;
  onQuickAdd: (product: B3Product, quantity?:number) => void;
  cart: CartItem[];
  total: number;
  cartArrival: number;
  setQty: (key:string,qty:number) => void;
  delivery: Delivery;
  setDelivery: (value:Delivery) => void;
  query: string;
  setQuery: (value: string) => void;
};

function minPrice(product: B3Product): number | null {
  const prices = product.variants.filter(variant => variant.available !== false).map(variant => variant.price);
  return prices.length ? Math.min(...prices) : null;
}

/** Imagen animada solo para el combo que coincide visualmente con el video entregado.
 * El MP4 distribuido NO tiene pista de audio. Pausar al salir de la vista,
 * al girar la tarjeta y cuando se oculta la pestaña.
 */
const STEAM_COMBO_ID = 'demo-combo-entero-medio';
export function SilentSteamProductVideo({ poster, active, url }: { poster?: string; active: boolean; url: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const video = videoRef.current;
    if (!video || failed) return;
    video.muted = true;
    if (reduced || !active || typeof IntersectionObserver === 'undefined') {
      video.pause();
      return;
    }
    let visible = false;
    const sync = () => {
      if (visible && active && !document.hidden) {
        void video.play().catch(() => { if (video.error) setFailed(true); });
      } else video.pause();
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting);
      sync();
    }, { threshold: 0.4 });
    observer.observe(video);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
      video.pause();
    };
  }, [active, reduced, failed]);
  if (failed) return poster
    ? <img src={poster} alt="Presentación del combo de pollo" loading="lazy" decoding="async"/>
    : <div className="b3-ci-photo-fallback"><span>B3</span><small>IMAGEN NO DISPONIBLE</small></div>;
  return <video
    ref={videoRef}
    className="b3-ci-steam-product-video"
    src={url}
    poster={poster}
    autoPlay={active && !reduced} muted playsInline loop
    preload="none"
    disablePictureInPicture
    aria-hidden="true"
    onError={() => setFailed(true)}
  />;
}
function DishPhoto({ product, priority = false, videoActive = false }: {
  product: B3Product; priority?: boolean; label?: boolean; videoActive?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const showSteamVideo = Boolean(product.videoUrl) && videoActive;
  return <div className="b3-ci-photo">
    {showSteamVideo
      ? <SilentSteamProductVideo key={product.videoUrl} url={product.videoUrl!} poster={product.imageUrl} active={videoActive}/>
      : product.imageUrl && !failed
        ? <img src={product.imageUrl} alt={product.name} loading={priority ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />
        : <div className="b3-ci-photo-fallback" aria-label="Imagen por publicar"><span>B3</span><small>IMAGEN POR PUBLICAR</small></div>}
    {!product.available && <span className="b3-ci-unavailable">NO DISPONIBLE</span>}
  </div>;
}

/* Un toque en la foto la gira; el botón de compra permanece separado. */
function FlipDishPhoto({ product, kind = 'dish', priority = false, onView }: { product: B3Product; kind?: 'dish'|'lead'|'reel'; priority?: boolean; onView?: (product:B3Product)=>void }) {
  const [flipped, setFlipped] = useState(false);
  const included = product.name.split(/\s+\+\s+/).filter(Boolean);
  const isReference = product.id.startsWith('demo-');
  const summary = product.kind === 'combo'
    ? 'Una combinación de pollo a la brasa, acompañamientos y bebida, ideal para compartir.'
    : product.kind === 'bebida'
      ? 'La bebida que acompaña tu elección, en su presentación indicada.'
      : 'Pollo a la brasa acompañado con todo lo que incluye esta presentación.';
  const backTitle = product.kind === 'combo' ? 'Tu combo, al detalle'
    : product.kind === 'bebida' ? 'Tu bebida' : 'Tu plato, al detalle';
  const base = kind === 'lead' ? 'b3-ci-lead-photo-button' : kind === 'reel' ? 'b3-ci-reel-photo' : 'b3-ci-dish-photo';
  const price = minPrice(product);
  const layoutProps = kind === 'dish' ? { layoutId: 'b3-image-' + product.id, transition: { type: 'tween' as const, duration: .48 } } : {};
  return <motion.button type="button" className={base + ' b3-ci-flip-photo'} data-product-id={product.id} {...layoutProps}
    aria-label={onView?'Ver detalles de '+product.name:(flipped ? 'Volver a la foto de ' : 'Girar foto y ver qué incluye ') + product.name}
    aria-pressed={onView?undefined:flipped} onClick={() => onView?onView(product):setFlipped(previous => !previous)}>
    <div className={'b3-ci-flip-inner' + (flipped ? ' is-flipped' : '')}>
      <div className={'b3-ci-flip-face b3-ci-flip-front' + (kind === 'lead' ? ' b3-ci-lead-photo' : '')}>
        <DishPhoto product={product} priority={priority} label videoActive={!flipped}/>
        <span className="b3-ci-flip-hint" aria-hidden="true">↻ QUÉ INCLUYE</span>
        {kind !== 'dish' && <span className={kind === 'lead' ? 'b3-ci-price-pill' : 'b3-ci-small-price'}>{price === null ? 'Consultar' : soles(price)}</span>}
      </div>
      <div className="b3-ci-flip-face b3-ci-flip-back">
        <div className="b3-ci-flip-back-heading">
          <span className="b3-ci-flip-kicker">UNA MIRADA A TU ELECCIÓN</span>
          <strong>{backTitle}</strong>
          <p>{summary}</p>
        </div>
        <div className="b3-ci-flip-includes">
          <span>ESTA PRESENTACIÓN INCLUYE</span>
          <div className="b3-ci-flip-parts">
            {included.map((item,i) => <span key={i}><Check size={14} aria-hidden="true"/>{item}</span>)}
          </div>
        </div>
        <div className="b3-ci-flip-bottom">
          <span>{price === null ? 'Precio por confirmar' : (isReference ? 'PRECIO REFERENCIAL · ' : '') + soles(price)}</span>
          <small>↶ TOCA PARA VOLVER</small>
        </div>
      </div>
    </div>
  </motion.button>;
}

/** Animate the visible subtotal only. Cart and checkout always keep the real amount. */
function AnimatedOrderSubtotal({ total }: { total: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(total);
  const shownRef = useRef(total);
  useEffect(() => {
    const from = shownRef.current;
    if (Math.abs(from - total) < .005) { shownRef.current = total; setShown(total); return; }
    if (reduced) { shownRef.current = total; setShown(total); return; }
    let frame = 0;
    let start: number | null = null;
    const duration = 460;
    const animate = (time: number) => {
      if (start === null) start = time;
      const progress = Math.min(1, (time - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = progress === 1 ? total : Math.round((from + (total - from) * eased) * 100) / 100;
      shownRef.current = next;
      setShown(next);
      if (progress < 1) frame = window.requestAnimationFrame(animate);
    };
    frame = window.requestAnimationFrame(animate);
    return () => window.cancelAnimationFrame(frame);
  }, [total, reduced]);
  return <span className="b3-ci-amount-number" aria-hidden="true">{soles(shown)}</span>;
}

export function CartaInmersiva({ data, demo, error, onOpen, onRecommendedOpen, onQuickAdd, cart, total, cartArrival, setQty, delivery, setDelivery, query, setQuery }: Props) {
  const [purchaseOpen,setPurchaseOpen]=useState(false);
  const [fastPath,setFastPath]=useState(false);
  const [reorder,setReorder]=useState<Array<{productId:string;quantity:number;name:string}>>(()=>{
    try {
      const value:unknown=JSON.parse(sessionStorage.getItem('b3-web-reorder-intent-v1')||'null');
      if(!value||typeof value!=='object'||Array.isArray(value))return [];
      const items=(value as {items?:unknown}).items;
      return Array.isArray(items)?items.filter((x):x is {productId:string;quantity:number;name:string}=>
        !!x&&typeof x.productId==='string'&&typeof x.name==='string'&&
        Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=99).slice(0,20):[];
    }catch{return [];}
  });
  const removeReorder=(id:string)=>setReorder(current=>{
    const result=current.filter(x=>x.productId!==id);
    try{
      if(result.length)sessionStorage.setItem('b3-web-reorder-intent-v1',JSON.stringify({items:result}));
      else sessionStorage.removeItem('b3-web-reorder-intent-v1');
    }catch{}
    return result;
  });
  const catalogStart=useRef<HTMLElement|null>(null);
  const goToProducts=()=>{
    setFastPath(true);
    window.requestAnimationFrame(()=>{
      const target=catalogStart.current;
      if(!target)return;
      const offset=(document.querySelector<HTMLElement>('.b3-ci-header')?.offsetHeight||79)+12;
      window.scrollTo({top:window.scrollY+target.getBoundingClientRect().top-offset,
        behavior:reduced?'instant':'smooth'});
    });
  };
  const cartCount=cart.reduce((sum,item)=>sum+item.qty,0);
  const openPurchase=()=>{setPurchaseOpen(true);window.scrollTo({top:0,behavior:'instant'});};
  const [searchOpen, setSearchOpen] = useState(false);
  const [infoOpen,setInfoOpen]=useState(false);
  const [trackingOpen,setTrackingOpen]=useState(false);
  const [activeOrders,setActiveOrders]=useState(()=>listWebOrders().filter(isTrackableWebOrder).length);
  const updateOrderCount=()=>setActiveOrders(listWebOrders().filter(isTrackableWebOrder).length);
  useEffect(()=>{
    updateOrderCount();
    window.addEventListener(WEB_ORDERS_CHANGED,updateOrderCount);
    window.addEventListener('focus',updateOrderCount);
    document.addEventListener('visibilitychange',updateOrderCount);
    return ()=>{window.removeEventListener(WEB_ORDERS_CHANGED,updateOrderCount);window.removeEventListener('focus',updateOrderCount);document.removeEventListener('visibilitychange',updateOrderCount);};
  },[purchaseOpen,trackingOpen]);
  useEffect(()=>{
    const flush=()=>{if(document.visibilityState==='visible')void flushRejectedWebOrderCloses();};
    flush();
    const timer=window.setInterval(flush,30000);
    window.addEventListener('online',flush);
    document.addEventListener('visibilitychange',flush);
    return ()=>{window.clearInterval(timer);window.removeEventListener('online',flush);document.removeEventListener('visibilitychange',flush);};
  },[]);
  useEffect(()=>{
    if(purchaseOpen||trackingOpen)return;
    let active=true,checking=false;
    const check=async()=>{
      if(!active||checking||document.visibilityState!=='visible')return;
      const pending=readCheckoutSession();
      if(!pending?.interactionId&&!pending?.reservationId)return;
      checking=true;
      try{if(pending.kind==='reservation')await pollWebReservation(pending);else await pollImmediateWebOrder(pending,data?.orderAcceptance?.enabled===false);}
      catch{}finally{checking=false;}
    };
    const timer=window.setInterval(()=>void check(),15000);
    return ()=>{active=false;window.clearInterval(timer);};
  },[purchaseOpen,trackingOpen,data?.orderAcceptance?.enabled]);
  const [categorySheet, setCategorySheet] = useState(false);
  const [activeCategory, setActiveCategory] = useState('');
  const [showTop, setShowTop] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const chipRail = useRef<HTMLDivElement>(null);
  const isCategoryJumping = useRef(false);
  const categoryJumpTimer = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const products = data?.products ?? [];
  const categories = data?.categories ?? [];
  const matching = useMemo(() => products.filter(product => `${product.name} ${product.description}`.toLocaleLowerCase('es-PE').includes(query.trim().toLocaleLowerCase('es-PE'))).sort((a,b) => (minPrice(a) ?? Number.MAX_VALUE) - (minPrice(b) ?? Number.MAX_VALUE)), [products, query]);
  // La Carta piloto abre con el último video facilitado por el cliente.
  // Solo la demo usa esta preferencia: los productos oficiales conservan su orden.
  const lead = products.find(p => p.id === STEAM_COMBO_ID && p.available && minPrice(p) !== null)
    ?? products.find(p => p.featured && p.available && minPrice(p) !== null)
    ?? products.find(p => p.available && minPrice(p) !== null);
  // Recomendados muestra exclusivamente los combos publicados. Se conserva
  // el nombre exacto del catálogo administrado, sin renombrar ni crear productos.
  const recommendedCombos = products.filter(p => {
    const categoryName=categories.find(c=>c.id===p.categoryId)?.name||'';
    const isCombo=p.kind==='combo'||/^combos?$/i.test(p.categoryId.trim())||/\bcombos?\b/i.test(categoryName);
    return isCombo&&p.available&&minPrice(p)!==null;
  });
  const categoryEntries = categories.map(category => ({ ...category, products: matching.filter(product => product.categoryId === category.id) }));
  const remaining = matching.filter(product => !categories.some(category => category.id === product.categoryId));
  const productCount = matching.length;

  useEffect(() => { if (searchOpen) searchInput.current?.focus(); }, [searchOpen]);
  useEffect(() => () => {
    if (categoryJumpTimer.current !== null) window.clearTimeout(categoryJumpTimer.current);
  }, []);
  useEffect(() => {
    if (!categorySheet) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setCategorySheet(false); };
    window.addEventListener('keydown', escape);
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', escape); };
  }, [categorySheet]);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 900);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>('[data-b3-ci-category]');
    if (!elements.length || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      const current = entries.filter(item => item.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (current && !isCategoryJumping.current) setActiveCategory((current.target as HTMLElement).dataset.b3CiCategory ?? '');
    }, { rootMargin: '-136px 0px -60% 0px', threshold: 0 });
    elements.forEach(element => observer.observe(element));
    return () => observer.disconnect();
  }, [data, query]);
  const moveTo = (id: string) => {
    const wasSheetOpen = categorySheet;
    setCategorySheet(false);
    setActiveCategory(id);
    isCategoryJumping.current = true;
    if (categoryJumpTimer.current !== null) window.clearTimeout(categoryJumpTimer.current);
    const scrollOnlyTheCorrectAxes = () => {
      const section = document.getElementById('b3-ci-cat-' + id);
      const headerHeight = document.querySelector<HTMLElement>('.b3-ci-header')?.offsetHeight ?? 79;
      const barHeight = document.querySelector<HTMLElement>('.b3-ci-sticky-categories')?.offsetHeight ?? 68;
      if (section) {
        const top = Math.max(0, window.scrollY + section.getBoundingClientRect().top - headerHeight - barHeight - 12);
        window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' });
      }
      // A chip's scrollIntoView also scrolls the document vertically: never use it here.
      const rail = chipRail.current;
      const chip = Array.from(rail?.querySelectorAll<HTMLButtonElement>('[data-chip]') ?? [])
        .find(button => button.dataset.chip === id);
      if (rail && chip) {
        const railRect = rail.getBoundingClientRect();
        const chipRect = chip.getBoundingClientRect();
        const left = Math.max(0, rail.scrollLeft + chipRect.left - railRect.left - (rail.clientWidth - chipRect.width) / 2);
        rail.scrollTo({ left, behavior: reduced ? 'instant' : 'smooth' });
      }
      categoryJumpTimer.current = window.setTimeout(() => { isCategoryJumping.current = false; }, reduced ? 100 : 1100);
    };
    // Cerrar primero el selector inferior y liberar el bloqueo de scroll.
    if (wasSheetOpen) window.requestAnimationFrame(() => window.requestAnimationFrame(scrollOnlyTheCorrectAxes));
    else scrollOnlyTheCorrectAxes();
  };
  const available = (p: B3Product) => p.available && minPrice(p) !== null;
  // Combos y promociones son las únicas categorías donde el cliente ve
  // nombre + descripción. Para platos comunes la descripción es el título;
  // si está vacía, usar el nombre sin inventar información.
  const isComboOrPromotion=(product:B3Product,categoryName='')=>
    product.kind==='combo' || /combo|promo(?:ci[oó]n)?/i.test(categoryName) ||
    /combo|promo/i.test(product.categoryId);
  const dishInfo=(product:B3Product,categoryName='')=>{
    const description=product.description?.trim()||'';
    const showBoth=isComboOrPromotion(product,categoryName);
    return <>
      <h4>{showBoth?product.name:(description||product.name)}</h4>
      {showBoth&&description&&<p>{description}</p>}
    </>;
  };
  const mainButton = (product: B3Product, extraClass = '') => {
    const variants=product.variants.filter(v=>v.available!==false);
    const oneTap=available(product)&&variants.length===1&&!product.sauces?.some(x=>x.available!==false)&&!product.extras?.some(x=>x.available!==false);
    return <div className="b3-ci-add-actions">
      <button type="button" className={`b3-ci-add ${extraClass}`}
        disabled={!available(product)} onClick={() => oneTap?onQuickAdd(product):onOpen(product)}>
        {oneTap?'Agregar al pedido':available(product)?'Elegir presentación':'No disponible'}
        <Plus size={19} strokeWidth={2.6}/>
      </button>

    </div>;
  };

  return <div className="b3-ci-shell">
    {purchaseOpen ? <CartaCompra cart={cart} total={total} data={data} delivery={delivery} demo={demo} setQty={setQty} setDelivery={setDelivery} onTracking={()=>{setPurchaseOpen(false);setTrackingOpen(true);}} onClose={()=>{setPurchaseOpen(false);window.scrollTo({top:0,behavior:'instant'});}}/> : <>
    <header className="b3-ci-header">
      <SiteLink className="b3-ci-brand" to={B3_CARTA_PILOT ? '/carta' : '/'} aria-label={B3_CARTA_PILOT ? 'Pollos B3, carta' : 'Ir al inicio de Pollos B3'}><img src="/brand/pollos-b3-logo.png" alt="Pollos B3"/></SiteLink>
      <div className="b3-ci-tools">
        <button aria-label={searchOpen ? 'Cerrar buscador' : 'Buscar plato'} aria-expanded={searchOpen} title="Buscar" onClick={() => setSearchOpen(open => !open)}><Search size={21}/></button>
        <button type="button" className="b3-ci-tracking-trigger" aria-label={`Mis pedidos, ${activeOrders} en seguimiento`} aria-haspopup="dialog" aria-expanded={trackingOpen} title="Seguimiento de pedidos" onClick={()=>setTrackingOpen(true)}><ClipboardList size={22}/>{activeOrders>0&&<span aria-hidden="true">{activeOrders}</span>}</button>
        <button className="b3-ci-cart" aria-label={`Abrir carrito, ${cartCount} productos`} onClick={openPurchase}><ShoppingBag size={21}/>{cartCount > 0 && <span>{cartCount}</span>}</button>
        <button type="button" aria-label="Información de Pollos B3" aria-haspopup="dialog" aria-expanded={infoOpen} title="Información" onClick={()=>setInfoOpen(true)}><Info size={21}/></button>
      </div>
    </header>
    {infoOpen&&<B3BusinessInfo stores={demo?[]:(data?.stores??[])} onClose={()=>setInfoOpen(false)}/>}
    <AnimatePresence initial={false}>{searchOpen && <motion.div className="b3-ci-search-bar" initial={reduced ? false : { height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}><Search size={20}/><input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar en la carta de Pollos B3" aria-label="Buscar en la carta"/>{query && <button aria-label="Limpiar búsqueda" onClick={() => setQuery('')}><X size={18}/></button>}</motion.div>}</AnimatePresence>

    <div className="b3-ci-content">
      {!query&&<div className="b3-ci-choice-rail" aria-label="Elige tu forma de comprar">
        <button type="button" className="b3-ci-choice-fast" onClick={goToProducts}>
          <ShoppingBag size={19}/> Quiero pedir ahora <ArrowUp size={16}/>
        </button>
      </div>}
      {reorder.length>0&&<section className="b3-ci-reorder" aria-label="Repetir selección">
        <div className="b3-ci-reorder-heading">
          <strong>Tu última selección</strong>
          <button type="button" onClick={()=>{setReorder([]);sessionStorage.removeItem('b3-web-reorder-intent-v1');}}>
            Cerrar <X size={15}/>
          </button>
        </div>
        <p>Elige de nuevo tus platos. Revisaremos precios, variantes y disponibilidad actual antes del pago.</p>
        {reorder.map(item=>{
          const product=products.find(p=>p.id===item.productId&&p.available);
          return <div className="b3-ci-reorder-row" key={item.productId}>
            <span>{item.quantity} × {item.name}</span>
            {product?<button type="button" onClick={()=>{
              if(product.variants.filter(v=>v.available!==false).length===1){
                onQuickAdd(product,item.quantity);
                removeReorder(item.productId);
              }else onOpen(product);
            }}>{product.variants.filter(v=>v.available!==false).length===1?'Agregar de nuevo':'Elegir opciones'}</button>
            :<small>Ya no disponible</small>}
          </div>;
        })}
      </section>}
      {fastPath&&<p className="b3-ci-fast-hint" role="status">Elige tu plato. Los productos con una sola presentación se agregan en un toque.</p>}
      {demo && <p className="b3-ci-design-notice">VISTA DE DISEÑO · CATÁLOGO DE DEMOSTRACIÓN. SIN PEDIDOS REALES.</p>}
      {!query && <>
        <div className="b3-ci-introduction"><span>CARTA DE HOY</span><strong>· Pollos B3</strong><small>Santa Anita, Lima</small></div>
        {lead && <section className="b3-ci-lead" aria-labelledby="b3-ci-lead-title">
          <FlipDishPhoto product={lead} kind="lead" priority/>
          <p className="b3-ci-pretitle">ELIGE A TU MANERA</p>
          <h1 id="b3-ci-lead-title">{isComboOrPromotion(lead,categories.find(c=>c.id===lead.categoryId)?.name)?lead.name:(lead.description?.trim()||lead.name)}</h1>
          {isComboOrPromotion(lead,categories.find(c=>c.id===lead.categoryId)?.name)&&lead.description?.trim()&&
            <p className="b3-ci-lead-description">{lead.description}</p>}
          <div className="b3-ci-lead-actions"><button className="b3-ci-primary" onClick={() => onOpen(lead)} disabled={!available(lead)}>Elegir · {minPrice(lead) === null ? 'Consultar' : soles(minPrice(lead)!)} <Plus size={18}/></button></div>
        </section>}
        {recommendedCombos.length > 0 && <section className="b3-ci-discoveries" aria-labelledby="b3-ci-discover-title">
          <div className="b3-ci-subheading"><h2 id="b3-ci-discover-title">Recomendados</h2><span>Desliza para ver combos <ChevronDown size={14}/></span></div>
          <div className="b3-ci-reel">{recommendedCombos.map(p => <article className="b3-ci-reel-card" key={p.id}>
            <FlipDishPhoto product={p} kind="reel" onView={onRecommendedOpen}/>
            <h3>{p.name}</h3><button className="b3-ci-reel-add" onClick={() => p.variants.filter(v=>v.available!==false).length===1?onQuickAdd(p):onOpen(p)}>{p.variants.filter(v=>v.available!==false).length===1?'Agregar +':'Elegir +'}</button>
          </article>)}</div>
        </section>}
      </>}

      <section ref={catalogStart} className="b3-ci-catalog" aria-labelledby="b3-ci-catalog-title">
        <div className="b3-ci-catalog-heading"><h2 id="b3-ci-catalog-title">La carta <span aria-hidden="true">↓</span></h2><span>{productCount} {productCount === 1 ? 'producto' : 'productos'}</span></div>
        {error && <p className="b3-ci-error" role="alert">No se pudo actualizar la carta: {error}</p>}
        <div className="b3-ci-sticky-categories">
          <div className="b3-ci-chips" ref={chipRail}>{categoryEntries.map(cat => <button key={cat.id} data-chip={cat.id} aria-current={activeCategory === cat.id ? 'true' : undefined} onClick={() => moveTo(cat.id)} className={activeCategory === cat.id ? 'is-selected' : ''}>{cat.name}</button>)}</div>
          <button type="button" className="b3-ci-all-categories" aria-label="Abrir todas las categorías" aria-expanded={categorySheet} onClick={() => setCategorySheet(true)}><List size={24}/></button>
        </div>
        {!matching.length && <div className="b3-ci-empty"><strong>La carta estará disponible aquí.</strong><p>{query ? 'No encontramos productos con esa búsqueda. Prueba con otro nombre.' : 'Los productos oficiales aparecerán cuando se conecte el administrador de Pollos B3.'}</p>{query && <button onClick={() => setQuery('')}>Mostrar toda la carta</button>}</div>}
        {categoryEntries.filter(cat => cat.products.length > 0).map(cat => <section id={`b3-ci-cat-${cat.id}`} data-b3-ci-category={cat.id} className="b3-ci-category-section" key={cat.id}>
          <div className="b3-ci-section-heading"><h3>{cat.name}</h3><span>{cat.products.length} {cat.products.length === 1 ? 'producto' : 'productos'}</span></div>
          {cat.products.map(product => <article className={'b3-ci-dish'+(!product.description?.trim()?' b3-ci-dish--compact':'')} key={product.id}>
            <FlipDishPhoto product={product}/>
            <div className="b3-ci-dish-copy">{dishInfo(product,cat.name)}<strong>{minPrice(product) === null ? 'Precio por confirmar' : soles(minPrice(product)!)}</strong>{mainButton(product)}</div>
          </article>)}
        </section>)}
        {remaining.length > 0 && <section id="b3-ci-cat-otros" data-b3-ci-category="otros" className="b3-ci-category-section"><div className="b3-ci-section-heading"><h3>Otros productos</h3><span>{remaining.length} productos</span></div>{remaining.map(product => <article className={'b3-ci-dish'+(!product.description?.trim()?' b3-ci-dish--compact':'')} key={product.id}><FlipDishPhoto product={product}/><div className="b3-ci-dish-copy">{dishInfo(product)}<strong>{minPrice(product) === null ? 'Precio por confirmar' : soles(minPrice(product)!)}</strong>{mainButton(product)}</div></article>)}</section>}
      </section>
      <footer className="b3-ci-endnote"><img src="/brand/pollos-b3-logo.png" alt=""/><span>POLLOS B3 · SANTA ANITA</span>{!B3_CARTA_PILOT && <><p>Vuelve al inicio para explorar la experiencia completa.</p><SiteLink to="/">Ir a Inicio <ArrowLeft size={16}/></SiteLink></>}</footer>
    </div>
    {cartCount>0&&!categorySheet&&<button type="button" className="b3-ci-buybar" onClick={openPurchase} aria-label={"Ver mi pedido, "+cartCount+" productos, subtotal "+soles(total)}>
      <span><b>{cartCount}</b> Ver mi pedido</span>
      <strong className="b3-ci-buybar-amount" aria-label={"Subtotal "+soles(total)}>
        <AnimatedOrderSubtotal total={total}/>
        <span className="b3-ci-buybar-arrow" aria-hidden="true">→</span>
        {cartArrival > 0 && <span key={cartArrival} className="b3-ci-cart-vapor" aria-hidden="true"><i/><i/><i/></span>}
      </strong>
      {cartArrival > 0 && <span key={cartArrival} className="b3-ci-cart-confirmation" aria-hidden="true">Añadido al pedido <Check size={13}/></span>}
    </button>}
    <AnimatePresence>{showTop && !categorySheet && <motion.button type="button" className="b3-ci-top" aria-label="Volver arriba" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:12}} onClick={() => window.scrollTo({top:0,behavior:reduced?'auto':'smooth'})}><ArrowUp size={16}/> Arriba</motion.button>}</AnimatePresence>
    <AnimatePresence>{categorySheet && <motion.div className="b3-ci-sheet-layer" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}}>
      <button className="b3-ci-sheet-backdrop" aria-label="Cerrar categorías" onClick={() => setCategorySheet(false)}/>
      <motion.section role="dialog" aria-modal="true" aria-labelledby="b3-ci-sheet-title" className="b3-ci-sheet" initial={reduced?false:{y:'100%'}} animate={{y:0}} exit={reduced?undefined:{y:'100%'}} transition={{duration:reduced?0:.32,ease:[.22,1,.36,1]}}>
        <div className="b3-ci-sheet-handle"/><div className="b3-ci-sheet-header"><h2 id="b3-ci-sheet-title">Categorías</h2><button aria-label="Cerrar" onClick={() => setCategorySheet(false)}><X size={21}/></button></div>
        {categoryEntries.map(cat => <button key={cat.id} type="button" className="b3-ci-sheet-category" onClick={() => moveTo(cat.id)}><span><strong>{cat.name}</strong>{cat.id === activeCategory && <small><Check size={14}/> Estás aquí</small>}</span><span>{cat.products.length} {cat.products.length === 1 ? 'producto' : 'productos'}</span></button>)}
        {remaining.length > 0 && <button className="b3-ci-sheet-category" onClick={() => moveTo('otros')}><strong>Otros productos</strong><span>{remaining.length} productos</span></button>}
      </motion.section>
    </motion.div>}</AnimatePresence>
    </>}
    {trackingOpen&&!purchaseOpen&&<OrdersTrackingPopup cart={cart} total={total} data={data} delivery={delivery} demo={demo} setQty={setQty} setDelivery={setDelivery} onCountChange={setActiveOrders} onClose={()=>setTrackingOpen(false)}/>}
  </div>;
}