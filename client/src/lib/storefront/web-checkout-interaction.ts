import type { B3Catalog } from './catalog';
import type { CartItem } from '@/pages/Home';
import type { CheckoutQuote } from './web-checkout-validation';
import { getWebOrderClient, type InteractionEntry } from './web-order-transport';
import { POLLOS_B3_APP_ID } from './mobile-config-adapter';
import { isWebOrderingEnabled } from './web-qa-config';
import { buildOrderApprovalForm, splitCustomerName, validatePublishedCart } from './web-order-flow';

/**
 * Pedido delivery: usa la cotización YA verificada antes de crear la interacción.
 * No recalcula reparto después de que el asesor aceptó, ni considera
 * aceptación técnica como respuesta comercial del asesor.
 */
export async function submitWebDeliveryApproval(input: {
  data: B3Catalog;
  cart: CartItem[];
  quote: CheckoutQuote;
  address: string;
  district: string;
  reference: string;
  customerName: string;
  customerPhone: string;
}): Promise<InteractionEntry> {
  if (!isWebOrderingEnabled())
    throw Error('La recepción de pedidos desde la web no está habilitada en este entorno.');
  if (input.quote.mode !== 'delivery')
    throw Error('El contrato de recepción de recojo web todavía no está certificado.');
  const checked = validatePublishedCart(input.data, input.cart);
  if (checked.revision !== input.quote.revision)
    throw Error('El catálogo se actualizó antes de registrar la solicitud.');
  const store = input.data.stores.find(s => s.id === input.quote.storeId &&
    s.available !== false && s.deliveryEnabled !== false && s.open !== false);
  if (!store) throw Error('La sede ya no puede recibir delivery.');
  const phone = input.customerPhone.trim();
  // Restricción actual de la API de atención: teléfono móvil peruano de 9 dígitos.
  if (!/^9\d{8}$/.test(phone))
    throw Error('Para registrar el pedido ingresa un celular peruano de 9 dígitos que empiece con 9.');
  const name = splitCustomerName(input.customerName);
  const address = input.address.trim(), district = input.district.trim(), reference = input.reference.trim();
  if (address.length < 6 || address.length > 180 || district.length < 2 ||
      district.length > 80 || reference.length > 180)
    throw Error('Revisa la dirección, distrito y referencia de entrega.');
  const client = await getWebOrderClient();
  // A previous uncertain interaction cannot be silently overwritten.
  const existing = client.readInteraction();
  if (existing && ['SUBMITTING','PENDING','ACCEPTED'].includes(existing.status))
    throw Error('Hay una solicitud anterior en curso. Recupérala o cancélala antes de crear otra.');
  const form = buildOrderApprovalForm(checked.items, checked.subtotal, address, district, reference);
  const entry = client.prepareInteraction({
    appId: POLLOS_B3_APP_ID, storeId: store.id, catalogRevision: checked.revision,
    items: checked.items.map(({productId, quantity}) => ({productId, quantity})),
    address, district,
    customer: {...name, phone, address, district, reference, mode:'delivery'},
    orderForm: form,
  });
  // Preservar la clave de idempotencia ante fallos de red.
  await client.createInteraction(entry);
  if (entry.messageDelivered !== true) await client.sendInteractionMessage(entry);
  if (entry.messageDelivered !== true)
    throw Error('El Integrador no certificó la entrega del formulario al agente.');
  return entry;
}

export async function pollWebApproval(entry: InteractionEntry): Promise<'ACCEPTED'|'REJECTED'|'EXPIRED'|'WAITING'> {
  const client = await getWebOrderClient();
  const result = await client.pollInteraction(entry);
  if (result.clientStatus === 'REJECTED') return 'REJECTED';
  if (['EXPIRED','CANCELLED'].includes(result.clientStatus)) return 'EXPIRED';
  if (result.clientStatus === 'ACCEPTED' && result.decision === 'ACCEPTED') return 'ACCEPTED';
  return 'WAITING';
}
export async function cancelWebApproval(entry: InteractionEntry): Promise<void> {
  const client = await getWebOrderClient();
  const result = await client.cancelInteraction(entry, {reason:'CANCEL'});
  if (result.status !== 'CANCELLED') throw Error('El servidor no confirmó la cancelación.');
}
export async function recoverWebApproval(): Promise<InteractionEntry|null> {
  const client = await getWebOrderClient();
  return client.readInteraction();
}
