import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';
import { validatePublishedCart } from './web-order-flow';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import { getB3MobileApiBase } from './api-base';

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
  const body: Record<string, unknown> = { appId: POLLOS_B3_APP_ID, mode: input.mode };
  if (input.mode === 'pickup') {
    const store = input.data.stores.find(s =>
      s.id === input.storeId && s.available !== false && s.pickupEnabled !== false && s.open !== false);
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
  }
  const url = import.meta.env.DEV || import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY === 'true' ? '/b3-mobile-api/fulfillment/resolve' :
    getB3MobileApiBase() + '/fulfillment/resolve';
  const response = await fetch(url, {
    method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body), signal: input.signal,
  });
  if (!response.ok) {
    if ([404, 409, 422].includes(response.status)) throw new Error('No hay cobertura o disponibilidad para esta modalidad en este momento.');
    throw new Error('No pudimos validar la disponibilidad (HTTP ' + response.status + ').');
  }
  const raw: unknown = await response.json();
  if (!isRecord(raw)) throw new Error('El Integrador devolvió una cotización inválida.');
  const storeId = typeof raw.storeId === 'string' ? raw.storeId : '';
  const store = input.data.stores.find(s => s.id === storeId);
  if (!store || store.available === false ||
      (input.mode === 'delivery' ? store.deliveryEnabled === false : store.pickupEnabled === false)) {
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
  {
    const availabilityUrl = (import.meta.env.DEV || import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY === 'true' ? '/b3-mobile-api' : getB3MobileApiBase()) +
      '/stores/' + encodeURIComponent(store.id) + '/agent-availability?appId=' +
      encodeURIComponent(POLLOS_B3_APP_ID);
    const availabilityResponse = await fetch(availabilityUrl, {
      method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json' }, signal: input.signal,
    });
    if (!availabilityResponse.ok)
      throw new Error('No hay un agente disponible para validar la solicitud en esta sede.');
    const availability: unknown = await availabilityResponse.json();
    if (!isRecord(availability) || availability.available !== true)
      throw new Error('La sede todavía no dispone de un agente para recibir pedidos.');
  }
  if (!Array.isArray(raw.paymentMethods))
    throw new Error('El Integrador no informó los métodos de pago publicados.');
  const paymentMethods = [...new Set(raw.paymentMethods
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(paymentName))];
  return {
    storeId, storeName: typeof raw.storeName === 'string' ? raw.storeName : store.name,
    mode: input.mode, deliveryFeePen: fee, revision: checked.revision, paymentMethods,
    agentCheckedAt: Date.now(),
  };
}

/** The UI may stay open while an agent disconnects; Android verifies the
 * agent independently before its first CREATE. Never recheck on idempotent
 * CREATE retry, because the original interaction may already exist. */
export async function confirmImmediateAgentBeforeCreate(quote: CheckoutQuote): Promise<void> {
  if (Date.now() - quote.agentCheckedAt < 30_000) return;
  const apiRoot = import.meta.env.DEV || import.meta.env.VITE_B3_USE_SAME_ORIGIN_PROXY === 'true'
    ? '/b3-mobile-api' : getB3MobileApiBase();
  let result: Response;
  try {
    result = await fetch(apiRoot + '/stores/' + encodeURIComponent(quote.storeId) +
      '/agent-availability?appId=' + encodeURIComponent(POLLOS_B3_APP_ID), {
      method:'GET',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{Accept:'application/json'}
    });
  } catch {
    throw Error('No se pudo confirmar que haya un agente en línea. No enviamos el pedido.');
  }
  if (!result.ok) throw Error('La disponibilidad del agente ya no está confirmada. Vuelve a validar el pedido.');
  const availability: unknown = await result.json();
  if (!isRecord(availability) || availability.available !== true || availability.status !== 'AVAILABLE' ||
      availability.storeId !== quote.storeId)
    throw Error('La sede no tiene un agente disponible. No se envió el pedido.');
}
