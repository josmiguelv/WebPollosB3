> **Actualización 03/12/2026:** consultar [operación vigente](OPERACION_VIGENTE_20261203.md) para arquitectura, contratos actuales, QA y producción. El contenido siguiente conserva antecedentes históricos; las afirmaciones de integración pendiente, publicación inicial y ramas antiguas no describen necesariamente el estado actual. No usar instrucciones históricas para cambiar flags o contratos productivos.

# Pollos B3 · Web Commerce (30/11/2026)

## Alcance y autorizaciones

Todos los cambios están únicamente en `josmiguelv/WebPollosB3`, rama `feat/b3-web-checkout-validation-20261130`.
Las implementaciones de Android, TU VERSO y del Administrador/Integrador se consultaron
**solo en lectura**. No hay modificaciones ni despliegues de esos tres sistemas.

No se rediseña la Carta: se mantienen entrada animada, vídeos, fichas FLIP,
constructor de combos, fotografías y microinteracción del carrito. La compra
permanece dentro de los cuatro pasos visuales de `CartaCompra`.

## Módulos implementados

- Publicación autoritativa de productos, revisión de catálogo, sedes y condiciones
  de aceptación, obtenidos de `/api/v1/mobile/config`.
- Delivery inmediato: ubicación GPS voluntaria del punto de entrega, dirección,
  cobertura/costo consultados en `/fulfillment/resolve`. Los importes no se
  determinan en frontend. Recojo inmediato: sede publicada habilitada.
- Delivery y recojo programados: `POST /reservations/quote`, creación idempotente,
  recuperación por `/reservations/by-key/{createKey}`, seguimiento autorizado,
  cancelación y selección de método por el contrato del Integrador.
- Invitado con nombre, apellido, celular, email opcional; sin cuenta ficticia.
  Un contrato autenticado de cuenta web no se ha verificado, por lo que login
  está pendiente. No se reutilizan contraseñas de la administración.
- Pedidos inmediatos: `POST /interactions`, FORM de aprobación con clave
  de idempotencia propia; estado de decisión comercial derivado de mensajes
  OUTBOUND del agente (no de asignación técnica), aceptación/rechazo.
- Para pedidos aprobados: ventana de pago del Integrador, segundo FORM,
  efectivo declarado o comprobante HTTPS firmado de Yape/Plin; solo se muestran
  métodos publicados. Tarjeta permanece bloqueada sin pasarela web validada.
- Recuperación de solicitud desde `sessionStorage`; si se pierde un ACK,
  no reenviar automáticamente un FORM incierto. Cancelación con ACK del servidor.
- Chat de pedido habilitado después de aceptación, enviado por canal de mensajes
  al Integrador. Cierre al entregar solo ante señal real del agente certificada
  por el backend.
- Pantalla `/pedidos` con consulta de estados y archivo limitado a la misma
  sesión. No fingir historial remoto de usuario autenticado.
- Proxy opcional Nginx de mismo origen exclusivamente para API móvil pública,
  configuración e imágenes; no incluir credenciales ni API administrativas.

## Seguridad y restricciones

**Importante:** `VITE_B3_WEB_ORDER_ENABLED=false` de forma predeterminada.
No activar `true` con pedidos/productos reales antes de completar CI,
pruebas de navegador con orígenes autorizados, compatibilidad de los contratos
de la rama desplegada del Integrador y prueba de flujo E2E con el agente.
Cualquier envío real crea solicitudes en el Integrador/TU VERSO y debe probarse
en un entorno autorizado. No se debe simular que ya se cobró.

`VITE_B3_USE_SAME_ORIGIN_PROXY=true` requiere servidor Nginx con la
configuración versionada; en otro hosting, mantener `false` y usar el
CORS autorizado del Integrador. Los tokens de seguimiento quedan limitados
a la sesión del navegador y no se exponen en URLs, logs ni analítica.

**Limitaciones actuales:** sin cuenta WEB autenticada no hay historial
multidispositivo, recuperación tras cerrar completamente una sesión, perfiles
persistentes o inicio de sesión real. Tampoco hay pasarela de tarjetas
certificada. Para reservas con Yape/Plin el Integrador expone registro de método
y estado pendiente, no una prueba WEB de pago verificado por sí sola.

## Validación

```powershell
git fetch origin
git switch feat/b3-web-checkout-validation-20261130
git pull --ff-only origin feat/b3-web-checkout-validation-20261130
npm install
npm run check:static
npm run check
npm run build
npm run dev
```

Abrir http://localhost:4321/carta y recorrer carrito, modalidad,
datos y validación del resumen. Para activar solicitudes reales en un entorno
QA autorizado configurar `VITE_B3_WEB_ORDER_ENABLED=true` y reiniciar Vite.
Dejar `false` en producción hasta certificación E2E.

**Matriz mínima E2E:** productos retirados/revisión, sedes cerradas,
pickup y delivery ahora/programado, GPS denegado, coordenadas cambiadas,
usuario invitado, asesor disponible/no disponible, aceptación y rechazo,
primer FORM ACK/timeout, confirmación de pago, segundo FORM ACK/timeout,
Yape/Plin con recibo válido/inválido, efectivo/cambio, vencimientos, recuperación
tras refrescar, cancelación/cierre, múltiples pedidos, CORS en hosting real,
red inestable, foco móvil 390px y escritorio, preferencia de movimiento reducido.

## Evidencia

Se incorporó `.github/workflows/b3-web-commerce-ci.yml` para verificaciones
estáticas, TypeScript y compilación Vite. La ejecución satisfactoria del workflow
y las pruebas en dispositivo **no están verificadas en esta entrega**.
Este documento no declara el checkout certificado para producción.
