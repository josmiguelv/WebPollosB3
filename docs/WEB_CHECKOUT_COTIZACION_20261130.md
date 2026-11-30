# Pollos B3 — checkout WEB: etapa de cotización segura (30/11/2026)

## Alcance

Esta rama modifica **solo WebPollosB3**. Android, Integrador/Administrador y TU VERSO se consultan en modo lectura y no se modifican. Se conservan la Carta inmersiva, FLIP, videos, carrito y navegación.

## Lo que se incorporó

- Se aprovecha el checkout existente dentro de Carta, sin reemplazar su estructura.
- Cliente invitado: puede completar sus datos sin registrar una cuenta ficticia.
- Delivery: dirección, distrito, referencia y ubicación GPS voluntaria. Cuando cambia la dirección, se invalida la ubicación anterior para no cotizar otro destino.
- Recojo: solo sedes publicadas habilitadas y abiertas según la configuración recibida.
- La acción **Validar cobertura y métodos de pago** llama al endpoint público de cotización del Integrador con `appId` oficial. El servidor determina la sede y la tarifa.
- Antes de mostrar una cotización se verifica el carrito publicado, la revisión del catálogo y los datos de respuesta.
- Los métodos de pago se muestran únicamente si son devueltos por la API; no se ofrecen tarjetas ni descuentos inventados.
- La cotización queda invalidada visualmente si cambia la modalidad, los artículos, la dirección, la ubicación o la revisión del catálogo.

## Límites conscientes

**No se activa todavía Confirmar pedido ni se cobra.** El checkout actual carece de integración extremo a extremo certificada con aceptación de agente, segundo FORM de pago, comprobante, cierres y recuperación. Validar una cotización no equivale a registrar un pedido.

No se simula inicio de sesión: se conserva el camino de invitado mientras se acuerda un contrato de autenticación WEB seguro. No se incorporan cambios de sesión en Android ni credenciales administrativas en el frontend.

Para activar compras reales se requiere revisar y certificar los contratos actuales del Integrador desde el navegador, CORS/autorización de origen, idempotencia de FORM, expiraciones, rechazo, pago y reanudación. El origen público de producción debe tener HTTPS.

## Verificación prevista

```bash
npm install
npm run check:static
npm run check
npm run build
```

Probar manualmente en móvil: permiso GPS concedido/denegado; cambio de dirección; sede cerrada; catálogo con revisión actualizada; API fuera de servicio; mezcla de artículos de demostración; respuesta sin métodos de pago; alternar delivery/recojo; navegación por los cuatro pasos.

El cambio se dejó en una rama de revisión; las pruebas ejecutables y QA con backend requieren entorno de CI o navegador conectado.
