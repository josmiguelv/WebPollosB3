import assert from 'node:assert/strict';
import fs from 'node:fs';

const css=fs.readFileSync('client/src/pages/carta-inmersiva.css','utf8');
const tsx=fs.readFileSync('client/src/pages/CartaInmersiva.tsx','utf8');
const scope=css.slice(css.lastIndexOf('/* B3 / ajuste de escala editorial'));
assert.ok(scope.length>1800,'Faltan ajustes de escala editorial B3');
for(const token of [
  'max-width:480px',
  '.b3-ci-lead-photo{aspect-ratio:4/3}',
  '.b3-ci-flip-photo.b3-ci-lead-photo-button{aspect-ratio:4/3}',
  '.b3-ci-dish-photo{aspect-ratio:4/3}',
  '.b3-ci-dish--compact .b3-ci-dish-photo{aspect-ratio:16/9}',
  '.b3-ci-reel-card{width:168px;min-width:168px}',
  '.b3-ci-reel-photo{height:126px}',
  '.b3-ci-add{min-height:46px}',
  '@media(max-width:350px)',
]){
 assert.ok(scope.includes(token),'Falta ajuste Qehay/B3: '+token);
}
assert.ok(tsx.includes("!product.description?.trim()?' b3-ci-dish--compact':''"),
  'El diseño 16:9 solo debe activarse en productos sin descripción del catálogo');
assert.ok(tsx.includes('<FlipDishPhoto product={product}/>'),
  'Preservar las fichas FLIP originales');
assert.ok(tsx.includes('onQuickAdd(p)')&&tsx.includes('onOpen(p)'),
  'Preservar los eventos de compra');
assert.ok(!scope.includes('display:none!important'),
  'No ocultar elementos de compra');
console.log('PASS: Carta B3 480px, fotos 4:3/16:9, carrusel y funciones preservadas');
