import fs from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>fs.readFileSync(path,'utf8');
const manifest=JSON.parse(read('client/public/manifest.webmanifest'));
assert.equal(manifest.display,'standalone','PWA debe abrir sin barra del navegador');
assert.equal(manifest.start_url,'/carta','La app instalada debe abrir Carta');
assert.equal(manifest.scope,'/','No limitar las rutas /pedidos');
assert.equal(manifest.theme_color,'#100b08','Identidad del splash Android');
assert.ok(Array.isArray(manifest.icons)&&manifest.icons.length>=2,'Faltan iconos PWA');
const images=[
 ['client/public/brand/pwa-icon-192.png',192],
 ['client/public/brand/pwa-icon-512.png',512],
 ['client/public/brand/pwa-icon-180.png',180],
];
for(const [file,size] of images){
 assert.ok(fs.existsSync(file),'Falta imagen móvil original: '+file);
 const png=fs.readFileSync(file);
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a','No es PNG: '+file);
 assert.equal(png.readUInt32BE(16),size,'Ancho incorrecto: '+file);
 assert.equal(png.readUInt32BE(20),size,'Alto incorrecto: '+file);
}
const kitSplash=fs.readFileSync('client/public/brand/b3_splash_background.avif');
assert.equal(kitSplash.subarray(4,12).toString(),'ftypavif',
 'La imagen proporcionada del kit Android debe ser un archivo AVIF válido');
assert.ok(kitSplash.length > 5000, 'El arte de la versión Android no puede estar vacío');
// New high-detail splash must be published as a fresh asset URL (avoid stale PWA cache).
const sharp=fs.readFileSync('client/public/brand/b3-splash-sharp-v2.avif');
assert.equal(sharp.subarray(4,12).toString(),'ftypavif','El splash mejorado debe ser AVIF válido');
assert.ok(sharp.length>120000&&sharp.length<600000,'Splash AVIF debe conservar detalle sin sobrepeso');
const sharpFallback=fs.readFileSync('client/public/brand/b3-splash-sharp-v2.webp');
assert.equal(sharpFallback.subarray(0,4).toString(),'RIFF','Fallback WebP inválido');
assert.equal(sharpFallback.subarray(8,12).toString(),'WEBP','Fallback WebP inválido');
assert.ok(sharpFallback.length>100000&&sharpFallback.length<750000,'El fallback debe conservar detalle');
const splash=fs.readFileSync('client/public/brand/android-splash.webp');
assert.equal(splash.subarray(0,4).toString(),'RIFF','Splash Android sin cabecera WebP');
assert.equal(splash.subarray(8,12).toString(),'WEBP','Splash Android no es WebP');
assert.ok(fs.existsSync('client/public/brand/android-header-logo.png'),'Falta el logo original Android');
const sw=read('client/public/sw.js');
for(const part of ["request.method!=='GET'","'/b3-mobile-api'","'/b3-mobile-config'","'/api/'","'payment-receipt'","caches.open","event.request"]){
 if(part==='event.request')assert.ok(sw.includes('event.request'));
 else if(part==="'payment-receipt'")assert.ok(sw.includes('payment-receipt'));
 else assert.ok(sw.includes(part),'No debe cachearse tráfico privado: '+part);
}
const intro=read('client/src/pages/Home.tsx');
for(const part of ['b3-mobile-splash','b3-splash-sharp-v2.avif',
 'CARTA_SPLASH_TOTAL_MS = 3000','String(percent).padStart','aria-valuenow']){
 assert.ok(intro.includes(part),'Falta splash móvil: '+part);
}
const html=read('client/index.html');
assert.ok(html.includes('/brand/b3-splash-sharp-v2.avif'),'Preload del splash nítido B3');
for(const part of ['rel="manifest"','apple-touch-icon','viewport-fit=cover']){
 assert.ok(html.includes(part),'Falta configuración PWA iOS: '+part);
}
const css=read('client/src/pages/carta-compra.css')+read('client/src/pages/carta-inmersiva.css');
for(const part of ['safe-area-inset-top','safe-area-inset-bottom','max-width:360px',
 'touch-action:manipulation','100dvh']){
 assert.ok(css.includes(part),'Falta soporte celular: '+part);
}
console.log('PASS: arte Android original, iconos 180/192/512, splash y PWA sin caché de pedidos.');

const splashCss=fs.readFileSync('client/src/pages/carta-inmersiva.css','utf8');
assert.ok(splashCss.includes('position:absolute;inset:0;width:100vw;height:100vh;height:100dvh'));
assert.ok(splashCss.includes('.b3-mobile-splash-stage::before')&&splashCss.includes("center/cover no-repeat"));
assert.ok(splashCss.includes('.b3-mobile-splash-art{object-fit:cover}')&&splashCss.includes('object-fit:contain;object-position:center center'));
assert.ok(!splashCss.includes('width:min(100vw,56.28dvh)'));
assert.ok(splashCss.includes('env(safe-area-inset-bottom,0px)'));
console.log('PASS: full viewport splash, protected original artwork and safe-area loader');

assert.ok(splashCss.includes('position:absolute;z-index:1;inset:0;display:block;width:100%;height:100%'));
assert.ok(splashCss.includes("url('/brand/b3-splash-sharp-v2.webp') center/contain no-repeat"));
