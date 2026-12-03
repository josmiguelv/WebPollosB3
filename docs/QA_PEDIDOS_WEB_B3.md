# QA y regresión vigente

Trabajar en rama QA, nunca cambiar producción para probar. Node 22: npm install; npm run check:static; npm run check; npm run build. npm run dev sirve localhost:4321. npm run qa:enable activa comercio solo en desarrollo mediante .env.local; npm run qa:disable al terminar. El backend puede ser real: coordinar agente y sede, no enviar pagos ni comprobantes ajenos. Los workflows de CI requieren ejecución; no asumir que corrieron.

## Matriz de aceptación
- Splash, carga inicial, catálogo vacío/error, medios oficiales y fallback.
- Orden de precios, recomendados, FLIP, carrito y persistencia.
- Recojo inmediato/programado y delivery inmediato/programado, GPS denegado, cobertura, sede cerrada y agente no disponible.
- Datos invitado, observaciones y referencias, primer FORM, aceptación/rechazo y timeout.
- Efectivo exacto/vuelto, Yape/Plin, comprobante, segundo FORM, decisión y cancelación.
- Chat texto/imágenes, recarga, pérdida de red, idempotencia y recuperación de ACK.
- Historial directo /pedidos, varios pedidos, preparación/despacho/entrega, cierre y encuesta.
- PWA instalación Android/iOS, actualización, offline sin compra, sin caché de API; responsive 320–768 px y movimiento reducido.

## Prueba independiente
En copia aislada con pedidos deshabilitados, npm run build, instalar Playwright sin modificar dependencias versionadas, npx playwright install chromium, npm run preview; ejecutar node scripts/qa-cleanup-browser.mjs. La prueba usa datos sintéticos, bloquea escrituras y no acredita video real ni PWA completa. Complementar con navegador y agente autorizado. Registrar fecha, SHA, evidencia, limitaciones y SUCCESS Railway. La aceptación manual de 12 pruebas del 03/12 está en [RELEASE](RELEASE.md); no equivale a ejecución independiente de Chromium.
