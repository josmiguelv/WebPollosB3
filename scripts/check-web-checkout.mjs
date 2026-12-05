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
assert.ok(view.includes('El local confirmará tu pedido y luego el pago.'), 'No marcar pagado sin confirmación comercial');
const commerce=fs.readFileSync('client/src/lib/storefront/web-commerce-client.ts','utf8');
for(const route of ['/interactions','/message','/status','/cancel','/payment-receipt','/payment'])
 assert.ok(commerce.includes(route), 'Falta ruta contractual del Integrador: '+route);
assert.ok(!commerce.includes('/api/admin/'), 'No usar endpoints administrativos');
const commerceFiles=[
 'client/src/lib/storefront/web-commerce-client.ts',
 'client/src/lib/storefront/web-reservations-client.ts',
 'client/src/pages/WebOrdersLive.tsx',
];
for(const file of commerceFiles)assert.ok(fs.existsSync(file),'Falta módulo web: '+file);
const checkout=fs.readFileSync('client/src/lib/storefront/web-commerce-client.ts','utf8');
const reservations=fs.readFileSync('client/src/lib/storefront/web-reservations-client.ts','utf8');
const adapter=fs.readFileSync('client/src/lib/storefront/mobile-config-adapter.ts','utf8');
for(const token of ['Idempotency-Key','X-Order-Access-Key','FORM_UNCERTAIN','PAYMENT_UNCERTAIN',
 '/payment-receipt/upload','/payment-receipt','PAYMENT_PENDING','paymentBaseline',
 'paymentMethods.includes','communication-close','sessionStorage'])assert.ok(checkout.includes(token),
 'No omitir protección de compra web: '+token);
for(const token of ['/reservations/quote','/reservations/by-key/','/reservations','paymentMethods.includes'])assert.ok(reservations.includes(token),
 'Contrato de reserva incompleto: '+token);
assert.ok(adapter.includes('paymentImages')&&adapter.includes('paymentOptions'),'Fotos oficiales de pago obligatorias');
assert.ok(view.includes('paymentImage'),'El checkout debe mostrar la imagen de pago publicada');
assert.ok(!view.includes("['Yape','Plin','Tarjeta','Pago al recibir']"),'Prohibidos medios simulados');
assert.ok(!checkout.includes('/api/admin/')&&!reservations.includes('/api/admin/'),
 'Prohibido usar API administrativa');
const qa=fs.readFileSync('client/src/lib/storefront/web-qa-config.ts','utf8');
const homepage=fs.readFileSync('client/src/pages/Home.tsx','utf8');
assert.ok(qa.includes("import.meta.env.DEV && import.meta.env.VITE_B3_QA_COMMERCE === 'true'"), 'QA debe requerir modo desarrollo');
assert.ok(!homepage.includes('showDemoCatalog')&&!homepage.includes('designFixtures')&&homepage.includes('() => blank')&&homepage.includes('let next: B3Catalog = { products: [], categories: [], stories: [], stores: [] }'), 'Todos los entornos inicializan catálogo vacío y excluyen datos de demostración');
assert.ok(fs.existsSync('scripts/qa-local.mjs') && fs.existsSync('.env.qa.example'), 'Configuración QA disponible');
assert.ok(quote.includes('confirmImmediateAgentBeforeCreate'), 'Verificar agente conectado antes de crear pedido');
assert.ok(view.includes('confirmImmediateAgentBeforeCreate(fresh)'), 'Web debe validar agente en el primer FORM');
assert.ok(!view.includes('Validar mi pedido')&&!view.includes('Solicitar aprobación')&&view.includes("readyToValidate?'Enviar pedido'"),'Un solo botón comercial');
assert.ok(view.includes('rememberQuote(await getReviewQuote())'),'Cotización automática al abrir resumen');
assert.ok(view.includes('const fresh=await getReviewQuote()')&&view.indexOf('if(changed){')<view.indexOf('prepared=prepareImmediateWebOrder'),'No enviar si cambió sede o tarifa');
assert.ok(view.includes('displayed.deliveryFeePen*100')&&view.includes('latestFingerprint.current!==fingerprint'),'Comparar importe confirmado y datos vigentes');
assert.ok(view.includes('if(inFlight.current)')&&view.includes('if(session||readCheckoutSession())'),'Bloquear doble envío y sesiones existentes');
assert.ok(view.includes('checkStoreAgent(s.id,controller.signal,true)'),'La selección consulta agentes antes de habilitar sedes');
assert.ok(!quote.includes('quote.agentCheckedAt < 30_000'),'No reutilizar disponibilidad antes de CREATE');
assert.ok(view.includes('beginImmediatePayment(result)'), 'Web debe iniciar el pago tras aceptación como Android');
assert.ok(view.includes('retryUncertainPaymentForm'), 'Reintentar FORM con la misma clave idempotente');
assert.ok(view.includes('x.imageUrl'), 'Resumen con imágenes oficiales de productos');
assert.ok(view.includes('receiptPreview'), 'Vista previa de comprobantes');
assert.ok(view.includes('b3-ci-buyflow-chat-media'), 'Mostrar imágenes recibidas del agente');
assert.ok(checkout.includes('approvalDeadlineAt'), 'Plazo de aceptación autoritativo');
assert.ok(checkout.includes('paymentFormKey'), 'Segundo FORM independiente con idempotencia');
assert.ok(reservations.includes("status==='AWAITING_PAYMENT'")&&reservations.includes("'AWAITING_VERIFICATION':'PAYMENT_PENDING'"),'Reserva aprobada abre selección de pago, no payment-wait inmediato');
assert.ok(view.includes("session.kind==='reservation'?'payment':'opening'"),'Recuperar reservas previamente guardadas como APPROVED');
assert.ok(reservations.includes("['APPROVED','PAYMENT_PENDING'].includes(s.stage)"),'Aceptar estado de pago propio de reserva');
assert.ok(!view.includes('selectWebReservationPayment(latest,method)'),'No ejecutar pago legado de reserva sin segundo FORM');
assert.ok(reservations.includes('return prepareImmediateWebOrder({')&&reservations.includes('scheduled:{date:input.quote.date,time:input.quote.time}'),'Programados usan interacción con fecha');
assert.ok(!reservations.includes("api('/reservations','POST'"),'No crear reserva legada para nuevas compras');
assert.ok(checkout.includes('scheduledApproval(prepared,store.name)')&&checkout.includes('scheduledPayment(s,input)'),'FORM 1 y FORM 2 programados');
assert.ok(checkout.includes('approvalBypass&&!s.date')&&checkout.includes('m.id!==s.approvalMessageId'),'No confundir aprobaciones ni saltar FORM 1 programado');
console.log('PASS: catálogo visual, agente conectado, validación comercial y pago con imágenes oficiales');

const paymentUI=fs.readFileSync('client/src/lib/storefront/payment-ui.ts','utf8');
const artwork=fs.readFileSync('client/src/pages/PaymentArtwork.tsx','utf8');
assert.ok(view.includes('cashBreakdown(paymentTotal,cashExact,cashAmount)')&&view.includes('Necesito vuelto'),'Cálculo exacto del efectivo y vuelto');
assert.ok(view.includes('cash.amountCents/100'),'Monto enviado al FORM inmediato');
assert.ok(artwork.includes('showModal()')&&artwork.includes('Descargar QR'),'QR oficial ampliable y descargable');
assert.ok(paymentUI.includes('image/jpeg')&&paymentUI.includes('credentials:'),'Descarga controlada de imagen oficial');
assert.ok(view.includes("const reservationPaymentBlocked=session?.kind==='reservation';")&&reservations.includes('Segundo formulario de reserva no habilitado'),'Bloquear solo pagos de reservas legadas sin segundo FORM');
assert.ok(view.includes("session.kind==='reservation'?'reservationRegistered':'success'")&&view.includes("paymentScreen==='reservationRegistered'?2:"),'No marcar pago confirmado para reserva registrada');
assert.ok(!reservations.includes("s.reservationId+'/payment','POST'"),'No llamar al endpoint de pago legado');
assert.ok(view.includes('validReceipt')&&view.includes('4*1024*1024'),'Comprobante inmediato validado antes del envío');

const waitingCss=fs.readFileSync('client/src/pages/carta-compra.css','utf8');
assert.ok(view.includes('className="b3-ci-wait-spinner" aria-hidden="true"/> Esperando respuesta del local')&&view.includes(`className="b3-ci-wait-spinner" aria-hidden="true"/> {session.paymentMethod==='cash'?'Esperando confirmación del pedido':'Esperando validación del pago'}`),'Indicador visual en los estados de espera existentes');
assert.ok(waitingCss.includes('@keyframes b3-ci-wait-spin')&&waitingCss.includes('@media(prefers-reduced-motion:reduce)'),'Animación circular con respeto a movimiento reducido');

assert.ok(checkout.includes("{variable:'Solicitud',value:publicOrderCode(s)||''}")&&!checkout.includes("{variable:'Solicitud',value:s.interactionId||''}"),'El segundo FORM inmediato utiliza referencia comercial corta');

assert.ok(checkout.includes("reason:'CLIENT_CANCELLED'")&&checkout.includes("result.communicationStatus!=='CLOSED'")&&checkout.includes("result.interactionId!==s.interactionId")&&checkout.includes("rejectionClosePending"),'Cierre autenticado de rechazo con confirmación real y reintentos');
assert.ok(checkout.includes('return savePolledWebOrder(s);'),'El rechazo detectado por polling registra el cierre');
assert.ok(view.includes('No pudimos confirmar tu pedido'),'Mensaje amigable del rechazo');

assert.ok(view.includes('coords,name:person.name,phone:person.phone,email:person.email,note:person.note}')&&reservations.includes('email:input.email,note:input.note'), 'Observaciones llegan al pedido programado de recojo y delivery');

assert.ok(view.includes("setDeliveryError(")&&view.includes('ref={deliveryErrorRef} role="alert"')&&view.includes('Estás fuera de nuestra zona de delivery'),'Respuesta visible de cobertura en entrega');
assert.ok(view.indexOf('ref={deliveryErrorRef} role="alert"')<view.indexOf('onClick={confirmDeliveryLocation}'),'Aviso junto a confirmar dirección');
assert.ok(view.includes("setCoords(null);setQuote(null);setReservationQuote(null);setValidatedKey('')"),'Cotización inválida no puede continuar');

// Keep the existing note payload, but collect it in the cart and show it in review.
const cartStep=view.indexOf("{step==='cart'&&<>");
const deliveryStep=view.indexOf("{step==='delivery'&&<>",cartStep);
assert.ok(cartStep>=0&&deliveryStep>cartStep);
assert.ok(view.slice(cartStep,deliveryStep).includes('id="b3-order-note"')&&view.slice(cartStep,deliveryStep).includes('maxLength={200}'));
assert.equal((view.match(/<textarea id="b3-order-note"/g)||[]).length,1);
assert.ok(!view.includes('Revisa los productos antes de continuar.'));
assert.ok(view.includes('className="b3-order-note-summary"')&&view.includes('{person.note.trim()}</b>'));
console.log('PASS: optional order observations in cart, review summary and existing submission payload');
