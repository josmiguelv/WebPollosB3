import fs from 'node:fs';
import assert from 'node:assert/strict';

const docker=fs.readFileSync('Dockerfile','utf8');
const nginx=fs.readFileSync('nginx.conf','utf8');
const env=fs.readFileSync('.env.example','utf8');

for(const part of [
 'FROM node:22-alpine AS build','RUN npm run check:static && npm run check && npm run build',
 'ARG VITE_B3_WEB_ORDER_ENABLED=false','ARG VITE_B3_USE_SAME_ORIGIN_PROXY=true',
 'COPY --from=build /app/dist/',
 'EXPOSE 8080','127.0.0.1:8080/healthz'
]) assert.ok(docker.includes(part),'Dockerfile de Railway incompleto: '+part);
assert.ok(/listen\s+0\.0\.0\.0:8080;/.test(nginx),'Puerto Railway incorrecto');
assert.ok(nginx.includes('location = /healthz'),'Railway requiere healthz');
assert.ok(nginx.includes('location = /sw.js'),'Worker PWA no debe quedar cacheado');
assert.ok(nginx.includes('location = /manifest.webmanifest'),'El manifiesto debe ser accesible');
assert.ok(nginx.includes('try_files $uri $uri/ /index.html'),'Rutas SPA faltantes');
for(const prefix of ['/b3-mobile-api/','/b3-mobile-config','/b3-mobile-images/'])
 assert.ok(nginx.includes(prefix),'Falta proxy de Integrador: '+prefix);
assert.ok(nginx.includes('proxy_set_header Authorization "";'),
 'No retransmitir tokens administrativos al upstream');
assert.ok(nginx.includes('proxy_set_header Cookie "";'),'No enviar cookies al upstream');
assert.ok(env.includes('VITE_B3_WEB_ORDER_ENABLED=false'),'Pedidos deshabilitados por defecto');
assert.ok(fs.existsSync('client/public/manifest.webmanifest'),'Falta PWA');
assert.ok(!docker.includes('VITE_B3_ENABLE_DESIGN_PREVIEW')&&!env.includes('VITE_B3_ENABLE_DESIGN_PREVIEW'),'Sin configuración de demostración');
console.log('PASS: contenedor Railway, puerto, API segura, salud, SPA y PWA');
