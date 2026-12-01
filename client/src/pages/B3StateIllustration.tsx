/** Ilustraciones oficiales proporcionadas por Pollos B3.
 * Un archivo AVIF independiente por estado: evita descargar imágenes ajenas
 * al paso comercial en curso y mantiene el encuadre circular original.
 */
export type B3StateArtKey =
  'delivery_unavailable'|'payment_confirmed'|'products_unconfirmed'|
  'request_cancelled'|'wait_first_form'|'wait_payment';

const art:Record<B3StateArtKey,{src:string;alt:string}>={
  delivery_unavailable:{
    src:'/brand/b3-order-states/b3_delivery_unavailable.avif',
    alt:'Pollos B3: delivery no disponible por ahora',
  },
  payment_confirmed:{
    src:'/brand/b3-order-states/b3_payment_confirmed.avif',
    alt:'Pollos B3: confirmación de pago',
  },
  products_unconfirmed:{
    src:'/brand/b3-order-states/b3_products_unconfirmed.avif',
    alt:'Pollos B3: productos no confirmados',
  },
  request_cancelled:{
    src:'/brand/b3-order-states/b3_request_cancelled.avif',
    alt:'Pollos B3: te esperamos pronto',
  },
  wait_first_form:{
    src:'/brand/b3-order-states/b3_wait_first_form.avif',
    alt:'Pollos B3: esperando confirmación del pedido',
  },
  wait_payment:{
    src:'/brand/b3-order-states/b3_wait_payment.avif',
    alt:'Pollos B3: esperando confirmación de pago',
  },
};

export function B3StateIllustration({state}: {state:B3StateArtKey}){
  const item=art[state];
  return <img className="b3-ci-state-art" src={item.src} alt={item.alt}
    width={420} height={420} decoding="async" loading="eager"/>;
}
