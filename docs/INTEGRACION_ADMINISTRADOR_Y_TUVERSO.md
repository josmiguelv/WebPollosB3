# Integración vigente — Pollos B3

Web y Android consumen el Integrador existente. El navegador no es autoridad de precios, disponibilidad, cobertura o pago. AppId com.integrab2g.pollosb3. Base HTTPS https://integrador.integra-b2g.com. No modificar backend ni TU VERSO desde este repositorio.

## Configuración y medios
GET /api/v1/mobile/config?appId=com.integrab2g.pollosb3&includeVideo=true. Adaptadores en client/src/lib/storefront. Productos, sedes, horarios, métodos y plazos publicados; videoEnabled/videoUrl/posterUrl y fallback de imagen. Sin catálogo demo. El proxy Vite/Nginx ofrece /b3-mobile-config, /b3-mobile-api y /b3-mobile-images.

## Transporte comercial
CartaCompra.tsx, web-commerce-client.ts, web-reservations-client.ts y scheduled-order-forms.ts son la fuente de verdad del cliente. Rutas relativas a /api/v1/mobile:
- /fulfillment/resolve: cobertura y tarifa; GPS voluntario.
- POST /reservations/quote: cotización programada, no creación de reserva transaccional.
- POST /interactions: creación idempotente; /interactions/{id}/message: FORM y mensajes; /status: reconciliación de decisión comercial.
- /interactions/{id}/payment: ventana de pago; /payment-receipt/upload y /payment-receipt: comprobante y FORM correspondiente.
- /interactions/{id}/chat-image: imagen de chat; /cancel y /communication-close: cancelación y cierre.
- POST /orders/{interactionId}/survey: encuesta tras entrega y cierre.

Los sufijos anteriores pertenecen a la interacción indicada, salvo encuesta. Consultar código para payloads, métodos, cabeceras y validación exactos; no inferir contratos nuevos. Acceso autorizado por clave de pedido, idempotencia y asociación app/sede. No exponer claves ni datos privados.

## Reglas
Cuatro modalidades: recojo/delivery ahora o programado. Programados usan el mismo transporte de interacción y dos FORM; kind=immediate distingue transporte, fecha/hora modalidad. No usar POST de pago de reserva legada para pedidos nuevos. Conservar lectura y cancelación de legados autorizados. Observaciones y referencia opcionales; efectivo declarado no es cobrado; Yape/Plin requieren comprobante y decisión comercial. No reenviar FORM incierto sin reconciliar. Chat tras aceptación, entrega real y cierre antes de encuesta. Sin prometer inventario reservado, tarjeta, cuenta autenticada o historial multidispositivo.

Ver [operación vigente](OPERACION_VIGENTE_20261203.md) y [QA](QA_PEDIDOS_WEB_B3.md).
