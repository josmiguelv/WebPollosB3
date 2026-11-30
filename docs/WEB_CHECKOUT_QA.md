# Pollos B3 — Checkout web adaptado del Android release (QA)

**Fecha revisión:** 30/11/2026. **Estado: rama de revisión y pruebas, NO autorizada para compras reales.** Repositorio editable único: \`josmiguelv/WebPollosB3\`. Sin cambios en Android, TU VERSO, Administrador Web ni Integrador.

## 1. Bases inspeccionadas en solo lectura
- Android \`josmiguelv/Aplicacion-Mobil\`, rama \`release/pollos-b3-playstore-v1\`, especialmente \`docs/INTEGRADOR_API.md\`, \`docs/RELEASE_TESTING.md\`, \`app/src/main/assets/app.js\`, \`order-availability.js\`, \`pickup-order-contract.js\`, \`MainActivity.java\`.
- Administrador/Integrador \`josmiguelv/Aplicacion-Web-Admin-Movil\`, rama \`fix/integrador-tuverso-outbound-image-relay-20261130\`, especialmente \`server/index.mjs\`, \`server/mobile-tuverso-routes.mjs\`, \`docs/MOBILE_PAYMENT_RECEIPT_API_20261124.md\`.
- El contrato Android usa un puente nativo Java para HTTPS, subida binaria, WebSocket y autenticación. El navegador NO tiene ese puente; el checkout web realiza fetch HTTPS limitado a rutas públicas por el Integrador, sin introducir tokens S2S, y NO abre un WebSocket de Android que requiere encabezados inaccesibles desde WebSocket del navegador.

## 2. Conservación integral de la Carta
Se conserva \`client/src/pages/CartaInmersiva.tsx\`, tarjetas de una columna, fotografías, video silencioso, efecto FLIP, categorías, recomendador, animación sobre-carrito-vapor y barra de carrito. Se adaptó solo la lógica e inputs dentro de \`client/src/pages/CartaCompra.tsx\` con los cuatro pasos \`cart → delivery → contact → payment\`. CSS adicional está restringido a \`.b3-website--menu\`.

## 3. Funcionalidad preparada
1. **Carrito:** solo UUID del catálogo vigente, revisión publicada y precios exactos. Nunca hacer POST de productos \`demo-*\`, precios cambiados o extras no soportados; el Integrador recalcula importes.
2. **Delivery:** dirección, distrito, referencia y coordenadas de ubicación introducidas o concedidas; el Integrador exige ubicación válida y devuelve importe de reparto provisional en **línea recta**. No afirmar ruta vehicular. El cliente debe comprobar que la ubicación corresponde al destino, especialmente para otra dirección.
3. **Recojo:** selección entre sedes publicadas y habilitadas; no se requiere GPS ni tarifa de reparto.
4. **Invitado:** nombres, apellidos, teléfono E.164 (\`+51...\` u otro país válido), email opcional; sin SMS de verificación. No confundir un teléfono introducido con identidad validada. Inicio Google Web requiere Firebase Web Auth/configuración y QA; no se simula.
5. **Disponibilidad:** \`GET /stores/{id}/agent-availability\` cuando \`consultOrderAvailability=true\`, con verificación de sede y respuesta.
6. **CREATE:** \`POST /interactions\` con Idempotency-Key UUID persistida, catálogo y customer válidos, sin precios proporcionados por navegador.
7. **FORM1:** \`POST /interactions/{id}/message\` con ticket de aprobación, clave de acceso y clave separada de mensaje. Solo ACK verificado habilita espera de aceptación comercial.
8. **Decisión 1:** lectura autenticada \`GET /interactions/{id}/status\`. \`ACCEPTED\` técnico de conversación NO aprueba el pedido; debe llegar mensaje válido del agente. No asumir aprobación por chat libre.
9. **Pago:** métodos únicamente de la cotización y configuración publicada, \`cash\` sin cargo por web o Yape/Plin con QR publicado, subida de comprobante binario JPEG/PNG/WebP hasta 4 MiB y URL de capacidad firmada del mismo Integrador; no anunciar tarjeta hasta existir contrato.
10. **FORM2:** obtener baseline de mensajes autenticados **antes** de enviar; enviar segundo ticket con otro Idempotency-Key y esperar ACK de FORM. Confirmar solo con respuesta válida **posterior** al baseline. Primer «Aceptar» nunca aprueba el segundo formulario.
11. **Plazos:** los contadores son locales y derivan de \`orderAcceptance\` y \`paymentTimeEnabled/paymentWaitMinutes\` cuando constan en \`/config\`. 00:00 no ejecuta un borrado ni inventa rechazo; se requiere respuesta autorizada y posible cancelación confirmada.
12. **Pedidos nuevos:** al confirmar el segundo FORM, se conserva un histórico local de la pestaña; se libera la compra anterior sin borrar productos añadidos al carrito durante la espera. No se pretende que sea historial entre dispositivos ni seguimiento de preparación en tiempo real.
13. **Fallos:** se conserva intento y claves en \`sessionStorage\`. La CREATE con ACK perdido se puede reintentar **solo con su misma clave y mismo cuerpo**, según idempotencia del Integrador. No se reenvían FORM inciertos. La subida binaria de comprobantes no ofrece contrato idempotente: ante resultado incierto no se duplica. Los errores de rate limit HTTP 429 no generan consultas concurrentes ni reintentos agresivos.

## 4. Protecciones de habilitación
\`\`\`ini
VITE_B3_API_BASE_URL=https://integrador.integra-b2g.com
VITE_B3_WEB_ORDER_ENABLED=false
\`\`\`
El valor \`false\` es obligatorio durante QA preliminar. Nunca habilitarlo en un build público sin autorizar creación de interacciones reales en un tenant y sede de pruebas, comprobar operadores conectados y documentar datos ficticios de prueba; abrir la Carta con flag false no envía POST de pedidos.

En desarrollo Vite usa \`/b3-mobile-api\` como reverse proxy al Integrador. En una publicación HTTPS estática se debe configurar CORS exacto o un reverse proxy de mismo origen y probarlo. No convertir \`VITE_*\` en almacenamiento de secretos. La protección CORS no reemplaza control de abuso.

## 5. Pruebas automatizadas
- \`npm run check\`: TypeScript.
- \`npm run check:static\`: incluye regresiones de Carta, catálogo, contratos de formularios, tarifas y \`scripts/check-web-guest-e2e.mjs\`.
- \`scripts/check-web-guest-e2e.mjs\`: simula **sin conexión a producción** dos compras secuenciales, distinción entre estado técnico y aceptación comercial, dos FORM independientes, retención de historial, tarifa de delivery derivada de coordenadas, prohibición de cancelar creación sin ACK y recuperación con la misma clave.
- \`npm run build\`: empaquetado de producción.
- **NINGUNA prueba automática anterior certifica aceptación o pago real en Railway.**

## 6. Pruebas manuales y bloqueos antes de producción
| Escenario | Validación pendiente |
|---|---|
| Catálogo | revision estable, stock y disponibilidad vigentes, sin producto «prueba», sin demo POST |
| Delivery otra dirección | confirmar coordenadas correctas y tarifa/coverage de la sede, no GPS incorrecto del comprador |
| Recojo | sede abierta y disponible, sin tarifa de reparto |
| FORM 1 | aceptación/rechazo y vencimiento real, latencia medida por tramo |
| FORM 2 Yape/Plin | QR vigente, archivo <4MiB, recepción y vista del asesor, segundo aceptar independiente |
| Efectivo | importe/vuelto validado, aceptación real del asesor |
| Error de red | CREATION reintenta MISMA clave, FORM incierto no reenvía, comprobante incierto no duplica |
| 2 clientes/pedidos | aislamiento de claves, estados y carritos |
| Cancelación | cierre confirmado y recuperación, sin borrar pedidos de terceros |
| Sesión | recarga, pestaña cerrada, histórico temporal, datos personales y limpieza |
| Google | **no integrado** en Web; requiere Firebase Web Auth y contrato de cuenta sin afectar al invitado |
| Reservas programadas | **no integradas** en esta fase web; requieren certificar contrato de fechas/horarios independiente |
| Chat y seguimiento | **no integrados** con autorización web de TU VERSO; no confundir historial local con tracking en vivo |
| Legal/privacidad | aprobar políticas y eliminación de datos de PR #1 antes de publicación comercial |
| Producción | HTTPS definitivo, CORS/Proxy, rate limiting, observabilidad, verificación en navegador móvil |
| UX | probar teclado, TalkBack/VoiceOver, iPhone, Android, recibos y pantallas pequeñas |

## 7. Límite de la entrega
Se trata de **integración web de QA con feature flag false**. No se ha modificado ni desplegado producción, no se ha enviado ningún pedido/pago real, no se han alterado tarifas, sedes ni conexiones TU VERSO. El objetivo es poder certificar el recorrido con personal autorizado antes de habilitar clientes reales.
