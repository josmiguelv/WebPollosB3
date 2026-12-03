# Contratos consumidos por Web

Fuente: código cliente de la línea estable 55a22b0 (revisado en 1a5185b). No es especificación exhaustiva del servidor ni autorización para cambiarlo. Rutas relativas a /api/v1/mobile; proxy /b3-mobile-api, configuración /b3-mobile-config. appId com.integrab2g.pollosb3. JSON salvo binarios. fetch credentials omit, cache no-store, redirect error. X-Order-Access-Key cuando corresponde; Idempotency-Key por operación. No registrar valores reales.

| Método y ruta | Solicitud | Validación cliente |
|---|---|---|
| GET /config | appId, includeVideo=true | catálogo publicado, revisión, sedes y medios |
| GET /stores/{storeId}/agent-availability | appId | available=true, status=AVAILABLE, storeId coincidente |
| POST /fulfillment/resolve | appId, mode; pickup storeId; delivery latitude, longitude, useGps=true | sede, revision, deliveryFeePen no negativo, pickup cero, paymentMethods; agente verificado aparte |
| POST /reservations/quote | appId, catalogRevision, mode, date, time; pickup storeId; delivery coordenadas, useGps, address, district, reference opcional | revision, storeId, mode, date/time, tarifa, métodos; cotización provisional |
| POST /interactions | appId, storeId, catalogRevision, customerExternalId, items [{productId,quantity}], customer con mode y dirección si delivery | UUID interactionId, storeId, PENDING/ACCEPTED; createKey |
| POST /interactions/{id}/message | appId, storeId, type FORM, form {title,subtitle,fields:[{variable,value}]} | delivered=true, type FORM, interactionId, UUID messageId; formKey/paymentFormKey |
| GET /interactions/{id}/status | appId, storeId | IDs coincidentes, status, acceptance.deadlineAt, messagesAvailable, agentMessages |
| POST /interactions/{id}/payment | appId, storeId | PAYMENT_PENDING/PAYMENT_AUTO_APPROVED, expiresAt; no confirma cobro |
| GET /interactions/{id}/payment | appId, storeId | reconciliación ventana de pago |
| POST /interactions/{id}/payment-receipt/upload | query appId, storeId; binario JPEG/PNG/WebP <=4 MiB | imageUrl HTTPS origen autorizado, UUID y firma s de 64 hex |
| POST /interactions/{id}/payment-receipt | appId, storeId, form con imageUrl | mismo ACK FORM, paymentFormKey |
| POST /interactions/{id}/message | appId, storeId, type TEXT, text hasta 8000 caracteres | delivered=true, type TEXT; UUID por mensaje |
| POST /interactions/{id}/chat-image | query appId, storeId; binario application/octet-stream, X-Chat-Image-Text: Imagen adjunta | JPEG/PNG/WebP 12 bytes–5 MiB, timeout 55s, delivered, IMAGE, interactionId, messageId, imageId; clave por imagen |
| POST /interactions/{id}/cancel | appId, storeId, reason CANCEL | status CANCELLED |
| POST /interactions/{id}/communication-close | appId, storeId, reason CLIENT_CANCELLED u ORDER_DELIVERED | interactionId, communicationStatus CLOSED; rechazo exige status CANCELLED, conserva REJECTED local |
| POST /orders/{interactionId}/survey | appId, storeId, rating, tags, comment | stored=true, interactionId; createKey |

Legados: GET /reservations/by-key/{createKey}, GET /reservations/{id}, POST /reservations/{id}/cancel. No usar creación/pago legado para nuevos pedidos. Programados usan cotización y transporte de interacción. No convertir IDs existentes.

Errores: fulfillment 409 fuera de cobertura si mensaje coincide, 409/404 sede no disponible, 422 ubicación inválida. Otros HTTP se muestran con error devuelto o genérico; no inferir significado universal. Respuesta no objeto se rechaza. Pérdida de ACK no prueba fracaso: conservar clave y payload; reconciliar, no crear otra interacción. Revisar funciones exactas de web-commerce-client.ts, web-reservations-client.ts y web-checkout-validation.ts antes de modificar. No se han verificado exhaustivamente esquemas de error ni límites del servidor.
