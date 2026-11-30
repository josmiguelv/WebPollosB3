import fs from 'node:fs';
import assert from 'node:assert/strict';
const quote = fs.readFileSync('client/src/lib/storefront/web-checkout-validation.ts','utf8');
const view = fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');
for (const part of [
  'validatePublishedCart', 'catalog', 'checked.revision', 'fulfillment/resolve',
  "credentials: 'omit'", "redirect: 'error'", 'paymentMethods', 'deliveryFeePen',
  'latitude', 'longitude', "mode === 'pickup'", 'signal: input.signal'
]) assert.ok(quote.includes(part), 'Falta protección de cotización: ' + part);
assert.ok(!quote.includes('/api/admin/'), 'El navegador no puede usar una API administrativa');
assert.ok(!quote.includes('localStorage'), 'Prohibido guardar datos personales en el validador');
assert.ok(view.includes('validateWebCheckout'), 'La Carta debe invocar la validación');
assert.ok(view.includes('session?.paymentMethods'), 'Usar únicamente métodos publicados y validados');
assert.ok(!view.includes("['Yape','Plin','Tarjeta','Pago al recibir']"), 'No mostrar medios ficticios');
assert.ok(view.includes('La confirmación depende del agente'), 'No marcar pagado sin confirmación comercial');
const commerce=fs.readFileSync('client/src/lib/storefront/web-commerce-client.ts','utf8');
for(const route of ['/interactions','/message','/status','/cancel','/payment-receipt','/payment'])
 assert.ok(commerce.includes(route), 'Falta ruta contractual del Integrador: '+route);
assert.ok(!commerce.includes('/api/admin/'), 'No usar endpoints administrativos');
console.log('PASS: cotización pública con revisión, cobertura y medios publicados; compra real protegida.');
