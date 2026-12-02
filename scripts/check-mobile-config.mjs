import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';

// Execute the actual pure TypeScript adapter with its type-only import erased.
const path = 'client/src/lib/storefront/mobile-config-adapter.ts';
const source = fs.readFileSync(path, 'utf8');
const compiled = ts.transpileModule(source, {
  fileName: path,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, strict: true },
  reportDiagnostics: true,
});
assert.equal((compiled.diagnostics ?? []).filter(d => d.category === ts.DiagnosticCategory.Error).length, 0, 'Sintaxis de adapter TS');
const exports = {};
new Function('exports', 'module', compiled.outputText)(exports, {exports});
const { normalizeMobileConfig, applyMobileConfig } = exports;
assert.equal(typeof normalizeMobileConfig, 'function');
assert.equal(typeof applyMobileConfig, 'function');

const endpoint = 'https://integrador.integra-b2g.com/api/v1/mobile/config?appId=com.integrab2g.pollosb3';
const payload = {
  ready: true, revision: 8, appId: 'com.integrab2g.pollosb3', schemaVersion: 1,
  stores: [{
    id: '0221b719-195a-45f9-a54a-08e4ef56625c',
    name: 'Nogales', active: true, address: 'Av. Argentina 1653, Callao 07001',
    latitude: -12.0506096, longitude: -77.1251313, radiusKm: 5,
    isOpen: true, closesAt: '23:00', pickup_enabled: true, delivery_enabled: true,
    deliveryPricingMode: 'PER_KM', deliveryRatePerKmPen: 2.5, deliveryFeePen: null,
  }],
  products: [{
    id: 'be8383ff-eed2-424f-856d-b5606e9262f2', name: 'prueba', category: 'Pollo',
    pricePen: 13, description: '1/4 de Pollo + papas + cremas + ensalada + gaseosa',
    image_url: '/api/v1/mobile/images/856c343c-9c64-42cd-9dd3-7a7019ac6c61',
  }],
};
const change = normalizeMobileConfig(payload, endpoint, true);
assert.equal(change.stores.length, 1);
assert.equal(change.stores[0].name, 'Nogales');
assert.equal(change.stores[0].address, 'Av. Argentina 1653, Callao 07001');
assert.equal(change.stores[0].radiusKm, 5);
assert.equal(change.stores[0].deliveryRatePerKmPen, 2.5);
assert.equal(change.stores[0].deliveryFeePen, null);
assert.equal(change.products.length, 1);
assert.equal(change.products[0].id, payload.products[0].id);
assert.equal(change.products[0].variants[0].price, 13);
assert.equal(change.products[0].categoryId, 'pollo');
assert.equal(change.products[0].imageUrl, '/b3-mobile-images/856c343c-9c64-42cd-9dd3-7a7019ac6c61');
const publicChange = normalizeMobileConfig(payload, endpoint);
assert.equal(publicChange.products[0].imageUrl, 'https://integrador.integra-b2g.com/api/v1/mobile/images/856c343c-9c64-42cd-9dd3-7a7019ac6c61');

const base = {
  products: Array.from({length: 14}, (_, i) => ({
    id: 'demo-' + i, name: 'Ejemplo ' + i,
    kind: i < 6 ? 'pollo' : i < 11 ? 'combo' : 'bebida',
    categoryId: i < 6 ? 'pollo' : i < 11 ? 'combo' : 'bebida',
    description: '', available: true, variants: [{id:'v',label:'V',price:20}],
  })),
  categories: [{id:'pollo',name:'Menú'},{id:'combo',name:'Combos'},{id:'bebida',name:'Bebidas'}],
  stories: [], stores: [{id:'old',name:'Local antiguo',address:'Antigua dirección'}],
};
let merged = applyMobileConfig(base,change);
assert.equal(merged.stores.length, 1, 'Locales antiguos eliminados del estado');
assert.equal(merged.stores[0].id, payload.stores[0].id);
assert.equal(merged.products.length, 15, '14 existentes + 1 remoto');
assert.equal(merged.categories.length, 3, 'Pollo utiliza categoría Menú existente');
merged = applyMobileConfig(merged, change);
assert.equal(merged.products.length, 15, 'Ningún duplicado con varias consultas');
merged = applyMobileConfig(merged, normalizeMobileConfig({...payload, stores:[], products:[]},endpoint));
assert.equal(merged.stores.length, 0, 'La lista vacía de locales es autoritativa');
assert.equal(merged.products.length, 14, 'Una lista oficial vacía retira todos los productos antiguos y conserva la demo');
// The current Integrador revision contains exactly seven published products.
const revision17Products = [
  {id:'fb971353-abc9-4d4c-989b-288593eafade',name:'1/2 pollo + papas',category:'Pollos',pricePen:20,
   image_url:'/api/v1/mobile/images/4498ff2c-0647-4aa1-b932-846cc4e64b25'},
  {id:'69d640f4-18b4-49b0-aea5-3687a3dba205',name:'1/2 pollo + papas + ensalada',category:'Pollos',pricePen:12,
   image_url:'/api/v1/mobile/images/88411fbd-bdbd-480f-b8c3-3a8c1be0d1a0'},
  {id:'01218380-7827-4ffb-8de0-f7997624ef82',name:'1/4 de pollo + papas',category:'Pollos',pricePen:10,
   image_url:'/api/v1/mobile/images/32e35969-9f78-4968-9e1a-1de876f0927a'},
  {id:'cc6cacde-73a6-492b-b81d-3f0a7a545575',name:'1/4 de pollo + papas + ensalada',category:'Pollos',pricePen:12,
   image_url:'/api/v1/mobile/images/2d1653b2-3741-44f7-b512-51a455c392e7'},
  {id:'929c47a6-1f15-433d-8181-81a15cbf54ce',name:'1 pollo + papas',category:'Pollos',pricePen:40,
   image_url:'/api/v1/mobile/images/21b58d86-6dd8-4faf-bb0f-34fae3534635'},
  {id:'422eab49-4b14-4ebf-8c70-82fce9af300e',name:'1 pollo + papas + ensalada',category:'Pollos',pricePen:45,
   image_url:'/api/v1/mobile/images/3e19d7af-4f17-40d9-a2dc-cc53dbc37c4f'},
  {id:'bbfa97c9-47ce-412a-9e5d-bf8339870787',name:'Combo 1',category:'Combos',pricePen:71,
   image_url:'/api/v1/mobile/images/c9bb121d-59eb-4b48-9d39-347c46c940d4'},
];
const revision17 = normalizeMobileConfig({
  ...payload, revision:17,
  stores:[{...payload.stores[0],id:'351f799f-2f7b-4a68-85aa-1811fb47d787',
    address:'Av. los Nogales 482, Santa Anita'}],
  products:revision17Products,
},endpoint,true);
const refreshed = applyMobileConfig(applyMobileConfig(base,change),revision17);
assert.equal(refreshed.revision,17,'Revisión real del catálogo');
assert.equal(refreshed.stores[0].id,'351f799f-2f7b-4a68-85aa-1811fb47d787');
assert.equal(refreshed.products.length,21,'14 platos demo + exactamente los siete publicados');
assert.deepEqual(
  refreshed.products.filter(p=>!p.id.startsWith('demo-')).map(p=>p.id),
  revision17Products.map(p=>p.id),
  'No revivir productos eliminados del catálogo anterior');
assert.equal(refreshed.products.some(p=>p.name.toLocaleLowerCase('es-PE')==='prueba'),false,
  'El producto retirado prueba no debe aparecer');
assert.equal(refreshed.products.find(p=>p.id===revision17Products[0].id)?.imageUrl,
  '/b3-mobile-images/4498ff2c-0647-4aa1-b932-846cc4e64b25',
  'Mantener las imágenes reales publicadas por el Integrador');
assert.throws(() => normalizeMobileConfig({...payload, products:undefined},endpoint),
  'Una respuesta sin lista de productos no puede borrar el catálogo local');
assert.throws(() => normalizeMobileConfig({...payload,ready:false}, endpoint));
assert.throws(() => normalizeMobileConfig({...payload,appId:'otra.app'}, endpoint));
assert.throws(() => normalizeMobileConfig({...payload,stores:[{id:'x'}]}, endpoint));
const main = fs.readFileSync('client/src/pages/Home.tsx','utf8');
const vite = fs.readFileSync('vite.config.ts','utf8');
assert.ok(main.includes('applyMobileConfig(next, mobile.value)'), 'Consumir API desde storefront');
assert.ok(main.includes('cacheMobileProducts(mobile.value)'), 'Guardar snapshot actualizado');
assert.ok(!main.includes('readCachedMobileProducts('),'No presentar productos obsoletos de localStorage al cargar');
assert.ok(!main.includes('mergeProductsAdditively(next, cached.products'), 'No reincorporar caché después de consultar la API');
assert.ok(main.includes('publishedIds.has(item.productId)'), 'Retirar del carrito un producto que ya no existe en el catálogo validado');
const cacheSource = fs.readFileSync('client/src/lib/storefront/mobile-config.ts','utf8');
assert.ok(!cacheSource.includes('mergeProductsAdditively('), 'El snapshot se reemplaza y no acumula retirados');
assert.ok(cacheSource.includes('products: update.products.slice(0, 250)'), 'Solo conservar productos de la última respuesta');
assert.ok(vite.includes("'/b3-mobile-config'") && vite.includes("'/b3-mobile-images'"), 'Vite proxy para CORS local');
console.log('PASS: catálogo revision 17 retira prueba, conserva 7 productos oficiales e imágenes y limpia carrito obsoleto.');
