# Máquina de estados del cliente

B3Stage en web-commerce-client.ts: 13 valores. No confundir con status técnico del Integrador ni estados del agente.

| Estado | Entrada / transición |
|---|---|
| PREPARED | carrito/cotización/datos validados, claves persistidas |
| CREATING | envío CREATE con createKey; conservar ante ACK perdido |
| FORM_UNCERTAIN | primer FORM sin ACK; recuperar mismo formKey y payload |
| WAITING_APPROVAL | primer FORM confirmado |
| APPROVED | aceptación comercial válida del agente; bypass explícito existe solo sin date, no usar como aceptación real de programados |
| PAYMENT_PENDING | servidor confirma inicio de pago y plazo |
| PAYMENT_UNCERTAIN | segundo FORM sin ACK; retryUncertainPaymentForm conserva payload y paymentFormKey |
| AWAITING_VERIFICATION | segundo FORM confirmado, espera decisión nueva |
| CONFIRMED | aceptación comercial posterior al baseline del pago; no significa efectivo cobrado |
| DELIVERED | señal de entrega y ACK CLOSED |
| REJECTED | rechazo comercial o estado servidor; cierre pendiente si interacción activa |
| EXPIRED | vencimiento informado por servidor |
| CANCELLED | cancelación confirmada o solicitud local sin interacción |

```mermaid
flowchart TD
 A[PREPARED] --> B[CREATING]
 B --> C[WAITING_APPROVAL]
 B --> U[FORM_UNCERTAIN]
 U --> C
 C --> D[APPROVED]
 D --> E[PAYMENT_PENDING]
 E --> F[AWAITING_VERIFICATION]
 E --> V[PAYMENT_UNCERTAIN]
 V --> F
 F --> G[CONFIRMED]
 G --> H[DELIVERED]
 H --> I[Encuesta]
 C --> R[REJECTED]
 F --> R
 C --> X[EXPIRED / CANCELLED]
 E --> X
```
Diagrama principal, no lista exhaustiva de transiciones. Estado técnico PENDING/ACCEPTED no basta para aprobar comercialmente. Mensajes aceptados: aceptar, acepto, aceptado, aceptada; rechazo: rechazar, rechazado, rechazada. Normalizar minúsculas, espacios y puntuación final. Primer FORM requiere ACK y decisión dentro de plazo; segundo excluye IDs del baseline y aprobación inicial. Descartar respuestas antiguas si sesión cambió. No retroceder terminales.

CONFIRMED se archiva y sigue rastreable. Preparación/despacho son progreso derivado de mensajes, no B3Stage nuevos. deliveryProgress: 1 confirmado, 2 preparación, 2.5 despacho/listo para recojo, 3 entregado. Cierre ORDER_DELIVERED exige mensaje entregado/pedido entregado y ACK CLOSED. Encuesta exige DELIVERED y communicationClosed. Rechazo usa CLIENT_CANCELLED en transporte, conserva REJECTED visible, reintento con backoff 15–300s; no confundir con cancelación voluntaria. Chat texto/imagen permitido en APPROVED, PAYMENT_PENDING, AWAITING_VERIFICATION, CONFIRMED; imagen además exige comunicación abierta.

GlobalOrderTracking: 15s solo visible y rastreable, checkoutPollingKeys/historyPollingKeys coordinan propiedad; no cancelan consulta ya iniciada. Terminales y reserva legada CONFIRMED no se rastrean. Historial conserva pedidos activos y hasta 15 cerrados sin pendientes. No garantizar notificaciones con navegador cerrado.
