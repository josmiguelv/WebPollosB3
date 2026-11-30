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
assert.ok(view.includes('currentQuote?.paymentMethods'), 'No inventar tarjetas ni métodos');
assert.ok(!view.includes("['Yape','Plin','Tarjeta','Pago al recibir']"), 'No mostrar medios ficticios');
assert.ok(view.includes('disabled type="button">Confirmar pedido'), 'No activar órdenes antes de completar el contrato');
console.log('PASS: cotización pública con revisión, cobertura y medios publicados; compra real protegida.');
