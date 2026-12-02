/** Ilustraciones oficiales proporcionadas por Pollos B3.
 * Un archivo independiente por estado: evita descargar imágenes ajenas
 * al paso comercial en curso y mantiene el encuadre circular original.
 */
export type B3StateArtKey =
  'delivery_unavailable'|'payment_confirmed'|'products_unconfirmed'|
  'request_cancelled'|'wait_first_form'|'wait_payment'|'order_confirmed';

const art:Record<B3StateArtKey,{src:string;alt:string}>={
  delivery_unavailable:{
    src:'/brand/b3-order-states/b3_delivery_unavailable.avif',
    alt:'Pollos B3: delivery no disponible por ahora',
  },
  payment_confirmed:{
    src:'/brand/b3-order-states/b3_payment_confirmed_v2.png',
    alt:'Pollos B3: confirmación de pago',
  },
  order_confirmed:{
    src:'/brand/b3-order-states/b3_payment_confirmed_v2.png',
    alt:'Pollos B3: pedido confirmado, pago en efectivo al recibir',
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
  // Reuse the supplied brand art, replacing the payment wording only for cash.
  if(state==='order_confirmed')return <div className="b3-ci-state-art b3-ci-cash-confirmed-art" role="img" aria-label={item.alt}>
    <img src={item.src} alt="" width={420} height={420} decoding="async" loading="eager"/>
    <span className="b3-ci-cash-confirmed-ribbon" aria-hidden="true"><strong>Pedido</strong><b>Confirmado</b></span>
  </div>;
  return <img className="b3-ci-state-art" src={item.src} alt={item.alt}
    width={420} height={420} decoding="async" loading="eager"/>;
}
