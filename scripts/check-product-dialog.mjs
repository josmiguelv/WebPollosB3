import fs from 'node:fs';
import assert from 'node:assert/strict';

const home=fs.readFileSync('client/src/pages/Home.tsx','utf8');
const carta=fs.readFileSync('client/src/pages/CartaInmersiva.tsx','utf8');
const css=fs.readFileSync('client/src/pages/quantity-popup.css','utf8');

assert.ok(!carta.includes('b3-ci-personalize'),'No mostrar botón ¿Qué lleva? en las tarjetas');
assert.ok(carta.includes('const dishInfo=')&&carta.includes("isComboOrPromotion("),
  'El detalle del plato debe ser único y combos/promociones mostrar ambos campos');
assert.ok(carta.includes("description||product.name"),
  'Si el producto no tiene descripción debe mostrarse su nombre, sin texto inventado');
assert.ok(!carta.includes('>\n        Personalizar\n'),'Quitar etiqueta Personalizar');
assert.ok(home.includes('createPortal(<motion.div className="b3-quantity-backdrop"'),
  'La ficha debe estar en un portal fuera de la Carta');
assert.ok(home.includes('if(app)app.inert=true;') && home.includes('if(app)app.inert=false;'),
  'La Carta debe quedar completamente bloqueada mientras está abierta la ficha');
assert.ok(!home.includes('onMouseDown={close} role="presentation"'),
  'El clic accidental fuera de la ficha no puede cerrar el popup');
assert.ok(home.includes("event.key==='Escape'") && home.includes("event.key!=='Tab'"),
  'Permitir cerrar con Escape y retener el foco dentro del diálogo');
assert.ok(home.includes('navigator.share({title:product.name'),
  'El botón compartir debe usar la hoja nativa del celular');
for(const network of ['wa.me/?text=','t.me/share/url?','facebook.com/sharer/sharer.php','twitter.com/intent/tweet']){
  assert.ok(home.includes(network),'Falta alternativa de compartir: '+network);
}
assert.ok(home.includes("shareUrl.searchParams.set('producto',product.id)") &&
  home.includes("new URLSearchParams(window.location.search).get('producto')"),
  'Los enlaces deben abrir la ficha del producto oficial');
assert.ok(home.includes('addCurrent') && home.includes('close();'),
  'Agregar debe mantener la lógica actual y cerrar el diálogo');
assert.ok(css.includes('.b3-quantity-backdrop') && css.includes('.b3-quantity-confirm'), 'Popup compacto con CTA visible');
assert.ok(home.includes('availableVariants.length>1&&') && home.includes('soles(unit*qty)'), 'Presentación solo si hay alternativas y total dinámico');
assert.ok(!home.includes('¿QUÉ LLEVA? · POLLOS B3')&&!home.includes('className="detail-sheet"'), 'No volver a mostrar ficha antigua');
assert.ok(!carta.includes('>Ver detalles</button>'), 'No duplicar acciones del destacado');
console.log('PASS: tarjeta sin ¿Qué lleva?, modal de variantes y compartir disponibles');
