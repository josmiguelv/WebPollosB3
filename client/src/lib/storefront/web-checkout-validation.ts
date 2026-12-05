import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';
import { validatePublishedCart } from './web-order-flow';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import { getB3MobileApiBase } from './api-base';
import { loadMobileConfig } from './mobile-config';
import { storeCanReceive, storeModeEnabled } from './store-reception';
import { minimumWebDeliveryFee } from './delivery-minimum';

export type CheckoutMode = 'delivery' | 'pickup';
export type CheckoutQuote = {
  storeId: string;
  storeName?: string;
  mode: CheckoutMode;
  deliveryFeePen: number;
  revision: number;
  paymentMethods: string[];
  agentCheckedAt: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
export async function checkStoreAgent(storeId:string,signal?:AbortSignal,strict=false):Promise<boolean>{
  const root=import.meta.env.DEV || import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY === 'true' ? '/b3-mobile-api' : getB3MobileApiBase();
  const response=await fetch(root+'/stores/'+encodeURIComponent(storeId)+'/agent-availability?appId='+encodeURIComponent(POLLOS_B3_APP_ID),{
    method:'GET',credentials:'omit',cache:'no-store',redirect:'error',headers:{Accept:'application/json'},signal,
  });
  if(!response.ok){if(strict)throw Error('No pudimos consultar la atención.');return false;}
  const value:unknown=await response.json();
  if(strict&&(!isRecord(value)||value.storeId!==storeId||typeof value.available!=='boolean'||!['AVAILABLE','UNAVAILABLE'].includes(String(value.status))))throw Error('No pudimos confirmar la atención.');
  return isRecord(value)&&value.available===true&&value.status==='AVAILABLE'&&value.storeId===storeId;
}
function safeMoney(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  return Math.round(value * 100) / 100;
}
function paymentName(value: string): string {
  const id = value.trim().toLowerCase();
  if (id === 'yape') return 'Yape';
  if (id === 'plin') return 'Plin';
  if (['cash', 'efectivo', 'cash_on_delivery'].includes(id)) return 'Efectivo';
  return value.trim();
}
/** Read-only quotation. The browser never submits payment, marks orders paid or trusts local totals. */
export async function validateWebCheckout(input: {
  data: B3Catalog;
  cart: CartItem[];
  mode: CheckoutMode;
  storeId?: string;
  latitude?: number;
  longitude?: number;
  signal?: AbortSignal;
}): Promise<CheckoutQuote> {
  const checked = validatePublishedCart(input.data, input.cart);
  const live=await loadMobileConfig(input.signal);
  if(live.revision!==checked.revision)throw Error('La carta cambió. Recarga y revisa tu carrito.');
  const body: Record<string, unknown> = { appId: POLLOS_B3_APP_ID, mode: input.mode };
  if (input.mode === 'pickup') {
    const store = live.stores.find(s => s.id === input.storeId && storeModeEnabled(s,'pickup') && storeCanReceive(s));
    if (!store) throw new Error('Selecciona un local habilitado para recojo.');
    body.storeId = store.id;
  } else {
    const { latitude, longitude } = input;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude) ||
        latitude < -90 || latitude > 90 ||
        typeof longitude !== 'number' || !Number.isFinite(longitude) ||
        longitude < -180 || longitude > 180) {
      throw new Error('Marca tu ubicación de entrega para calcular la cobertura y el reparto.');
    }
    body.latitude = latitude;
    body.longitude = longitude;
    body.useGps = true;
  }
  const url = import.meta.env.DEV || import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY === 'true' ? '/b3-mobile-api/fulfillment/resolve' :
    getB3MobileApiBase() + '/fulfillment/resolve';
  const response = await fetch(url, {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body), signal: input.signal,
  });
  if (!response.ok) {
    const failure=await response.json().catch(()=>null);
    const reason=isRecord(failure)&&typeof failure.error==='string'?failure.error:'';
    if(response.status===409&&/fuera de la cobertura/i.test(reason))throw Error('Tu dirección está fuera de cobertura.');
    if(response.status===422)throw Error('No pudimos validar tu ubicación. Confirma nuevamente tu dirección.');
    if(response.status===409||response.status===404)throw Error('No hay una sede disponible para esta modalidad en este momento.');
    throw new Error('No pudimos validar la disponibilidad (HTTP ' + response.status + ').');
  }
  const raw: unknown = await response.json();
  if (!isRecord(raw)) throw new Error('El Integrador devolvió una cotización inválida.');
  const storeId = typeof raw.storeId === 'string' ? raw.storeId : '';
  const store = live.stores.find(s => s.id === storeId);
  if (!store || !storeModeEnabled(store,input.mode) || !storeCanReceive(store)) {
    throw new Error('La sede cotizada no coincide con los locales publicados.');
  }
  if (input.mode === 'pickup' && storeId !== input.storeId)
    throw new Error('La sede de recojo cambió. Vuelve a validarla.');
  const revision = raw.revision;
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision !== checked.revision)
    throw new Error('El catálogo cambió. Actualiza tu pedido antes de continuar.');
  const fee = safeMoney(raw.deliveryFeePen);
  if (fee === null) throw new Error('No se recibió una tarifa de entrega validada.');
  if (input.mode === 'pickup' && fee !== 0)
    throw new Error('La cotización de recojo contiene un cargo inesperado.');
  // Android refuses a first FORM unless a live agent has been verified.
  // Pickup always checks the agent. Delivery also requires the store to have
  // commercial availability checking configured; a false/unknown value is
  // not permission to create an unattended order.
  if (input.mode === 'delivery' && store.consultOrderAvailability !== true)
    throw new Error('Esta sede no tiene habilitada la validación comercial de delivery.');
  if(!await checkStoreAgent(store.id,input.signal)||!storeCanReceive(store))
    throw Error('La sede no dispone de un agente o ha finalizado su horario de recepción.');
  if (!Array.isArray(raw.paymentMethods))
    throw new Error('El Integrador no informó los métodos de pago publicados.');
  const paymentMethods = [...new Set(raw.paymentMethods
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(paymentName))];
  if(!paymentMethods.some(m=>['Yape','Plin','Efectivo'].includes(m)))throw Error('La sede no tiene medios de pago utilizables publicados.');
  return {
    storeId, storeName: typeof raw.storeName === 'string' ? raw.storeName : store.name,
    mode: input.mode, deliveryFeePen: minimumWebDeliveryFee(fee,input.mode,raw.routeDistanceKm,store.deliveryPricingMode,store.deliveryRatePerKmPen), revision: checked.revision, paymentMethods,
    agentCheckedAt: Date.now(),
  };
}

/** The UI may stay open while an agent disconnects; Android verifies the
 * agent independently before its first CREATE. Never recheck on idempotent
 * CREATE retry, because the original interaction may already exist. */
export async function confirmImmediateAgentBeforeCreate(quote: CheckoutQuote): Promise<void> {
  const live=await loadMobileConfig();
  const store=live.stores.find(s=>s.id===quote.storeId);
  if(live.revision!==quote.revision||!store||!storeModeEnabled(store,quote.mode)||!storeCanReceive(store))
    throw Error('La carta o la disponibilidad de la sede cambió. Vuelve a validar el pedido.');
  if(quote.mode==='delivery'&&store.consultOrderAvailability!==true)
    throw Error('La validación comercial de delivery ya no está habilitada.');
  if(!await checkStoreAgent(store.id)||!storeCanReceive(store))
    throw Error('No hay un agente disponible o la sede ha cerrado. No se envió el pedido.');
}
