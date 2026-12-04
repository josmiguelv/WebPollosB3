import fs from 'node:fs';import assert from 'node:assert/strict';
const server=fs.readFileSync('server/b3-maps.mjs','utf8');const view=fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');const hook=fs.readFileSync('client/src/lib/storefront/delivery-search.ts','utf8');
for(const s of ['BEGIN IMMEDIATE','RAILWAY_VOLUME_MOUNT_PATH','[250,7750]','[200,6200]','B3_GOOGLE_PLACES_ENABLED','location,formattedAddress,addressComponents'])assert.ok(server.includes(s));
assert.ok(view.includes('search.select(s.id)')&&view.includes('maps/embed/v1/place')&&view.includes('setGpsPoint(null);search.edit()'));
assert.ok(hook.includes('},700)')&&!hook.includes('GOOGLE_PLACES_SERVER_KEY'));
console.log('PASS: Google Maps QA wiring and fail-closed guards (static)');
