# Diagnóstico operativo

Primero registrar entorno, SHA, despliegue, hora Perú, pasos y error sanitizado. No copiar claves, PII ni comprobantes. Diagnóstico de otros servicios solo lectura.

| Síntoma | Revisar / actuación segura |
|---|---|
| Catálogo vacío | config, ready, revision, productos y proxy; no activar datos ficticios |
| Video ausente | includeVideo=true, media.videoEnabled, URL, MIME, poster, visibilidad; conservar fallback |
| Agente no disponible | sede, modalidad, horario y agent-availability; no forzar aprobación |
| Cotización falla | revision, GPS/useGps, storeId, tarifa; repetir validación sin crear pedido |
| Primer FORM incierto | interactionId, formKey, ACK; recuperar mismo payload, no duplicar CREATE |
| Segundo FORM incierto | paymentFormKey, baseline, plazo, ACK; retryUncertainPaymentForm, no subir otro recibo automáticamente |
| Pago no confirmado | distinguir ACK, decisión nueva del agente y plazo; no marcar cobrado |
| Imagen no visible | respuesta IMAGE, URL firmada, IndexedDB, object URL y estado chat; no limpiar datos indiscriminadamente |
| Estado no avanza | status, messagesAvailable, IDs, aliases y polling ownership; no inventar estado |
| Rechazo/cierre pendiente | rejectionClosePending, ACK y backoff; preservar rechazo |
| Entrega sin encuesta | mensaje real, ACK CLOSED, DELIVERED, elegibilidad de encuesta |
| PWA antigua | manifest, SW, assets y actualización; evitar borrar almacenamiento de pedidos |
| Railway falla | SHA, Build Logs, primera aserción o error TS; reproducir check:static/check/build; no desactivar pruebas |

Si hay error productivo, detener nuevas publicaciones, conservar evidencia y solicitar autorización para rollback al último SUCCESS. /healthz solo prueba contenedor. Ver RELEASE y QA. No ejecutar operaciones reales como diagnóstico sin coordinación.
