import fs from 'node:fs';
import assert from 'node:assert/strict';

const carta=fs.readFileSync('client/src/pages/CartaInmersiva.tsx','utf8');
const home=fs.readFileSync('client/src/pages/Home.tsx','utf8');
const modal=fs.readFileSync('client/src/pages/RecommendedComboModal.tsx','utf8');
const style=fs.readFileSync('client/src/pages/recommended-combo-modal.css','utf8');
assert.ok(carta.includes('kind="reel" onView={onRecommendedOpen}'),
  'La fotografía de Recomendados debe abrir el popup');
assert.ok(carta.includes('onView?onView(product):setFlipped'),
  'El FLIP debe seguir disponible para los demás platos');
assert.ok(carta.includes('recommendedCombos.map(p =>'),
  'El popup solo debe ser accesible desde combos publicados');
assert.ok(home.includes('onRecommendedOpen={setRecommendedProduct}')&&
  home.includes('<RecommendedComboModal'), 'Conectar vista de recomendados');
assert.ok(home.includes('options.length===1')&&home.includes('options.length>1'),
  'Mantener selector cuando hay varias presentaciones');
assert.ok(modal.includes('role="dialog"')&&modal.includes('aria-modal="true"')&&
  modal.includes('root.inert=true')&&modal.includes('root.inert=false'),
  'El popup debe bloquear el fondo');
for(const token of ['<h2 id="b3-recommended-title">{product.name}</h2>',
 'product.description?.trim()','soles(price)','Agregar al pedido ·',
 'Compartir este plato','navigator.share','onClose','Maximize2']){
 assert.ok(modal.includes(token),'Falta información o acción: '+token);
}
assert.ok(!modal.includes('demo-products')&&!modal.includes('price: 12'),
  'No insertar nombres o precios ficticios');
assert.ok(style.includes('.b3-recommended-photo')&&
  style.includes('.b3-recommended-actions'),'Popup debe adaptarse a celulares');
console.log('PASS: Recomendados abre popup de combo, CTA compra, compartir y bloqueo de fondo');
