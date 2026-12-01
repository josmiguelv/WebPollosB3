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
for(const part of ['b3-mobile-splash','b3_splash_background.avif',
 'CARTA_SPLASH_TOTAL_MS = 3000','String(percent).padStart','aria-valuenow']){
 assert.ok(intro.includes(part),'Falta splash móvil: '+part);
}
const html=read('client/index.html');
assert.ok(html.includes('/brand/b3_splash_background.avif'),'Preload del arte del kit Android');
for(const part of ['rel="manifest"','apple-touch-icon','viewport-fit=cover']){
 assert.ok(html.includes(part),'Falta configuración PWA iOS: '+part);
}
const css=read('client/src/pages/carta-compra.css')+read('client/src/pages/carta-inmersiva.css');
for(const part of ['safe-area-inset-top','safe-area-inset-bottom','max-width:360px',
 'touch-action:manipulation','100dvh']){
 assert.ok(css.includes(part),'Falta soporte celular: '+part);
}
console.log('PASS: arte Android original, iconos 180/192/512, splash y PWA sin caché de pedidos.');
