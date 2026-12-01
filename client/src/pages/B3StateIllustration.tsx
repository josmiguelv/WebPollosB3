/**
 * Arte comercial provisto por Pollos B3 (seis imágenes, sin estados inventados).
 * Un atlas AVIF permite descargar una sola imagen en el móvil.
 * Celdas 3×2: delivery, pago confirmado, productos, despedida, espera FORM, espera pago.
 */
export type B3StateArtKey =
  'delivery_unavailable'|'payment_confirmed'|'products_unconfirmed'|
  'request_cancelled'|'wait_first_form'|'wait_payment';

const art:Record<B3StateArtKey,{position:string;label:string}>={
  delivery_unavailable:{position:'0% 0%',label:'Pollos B3: delivery no disponible por ahora'},
  payment_confirmed:{position:'50% 0%',label:'Pollos B3: confirmar pago'},
  products_unconfirmed:{position:'100% 0%',label:'Pollos B3: productos no confirmados'},
  request_cancelled:{position:'0% 100%',label:'Pollos B3: te esperamos pronto'},
  wait_first_form:{position:'50% 100%',label:'Pollos B3: esperando confirmación'},
  wait_payment:{position:'100% 100%',label:'Pollos B3: esperando confirmación de pago'},
};

export function B3StateIllustration({state}: {state:B3StateArtKey}){
  const item=art[state];
  return <div className="b3-ci-state-art" role="img" aria-label={item.label}
    style={{backgroundPosition:item.position}}/>;
}
