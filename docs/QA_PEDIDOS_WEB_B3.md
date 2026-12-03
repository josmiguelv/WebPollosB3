> **Actualización 03/12/2026:** consultar [operación vigente](OPERACION_VIGENTE_20261203.md) para arquitectura, contratos actuales, QA y producción. El contenido siguiente conserva antecedentes históricos; las afirmaciones de integración pendiente, publicación inicial y ramas antiguas no describen necesariamente el estado actual. No usar instrucciones históricas para cambiar flags o contratos productivos.

# Pollos B3 — probar compras WEB desde Windows

Este procedimiento activa el checkout solamente en Vite local, y sustituye los artículos visuales de demostración por los productos publicados del Integrador. No modifica Android, TU VERSO ni el Administrador.

## Actualizar y comprobar

```powershell
git fetch origin
git switch feat/b3-web-checkout-validation-20261130
git pull --ff-only origin feat/b3-web-checkout-validation-20261130
npm install
npm run qa:enable
npm run check:static
npm run check
npm run build
npm run dev
```

Abre http://localhost:4321/carta. Las solicitudes comerciales y de pago estarán habilitadas solamente si `VITE_B3_QA_COMMERCE=true` y Vite está en modo desarrollo.

Si no aparecen platos oficiales, verifica el mensaje de sincronización de API antes de continuar. No se permiten pedidos con productos demo. Vacía cualquier carrito anterior si quedan artículos de prueba.

## Flujo de prueba

1. Selecciona un producto oficialmente publicado y agrégalo al carrito.
2. Prueba recojo inmediato y delivery (para delivery permite GPS donde realmente se entrega).
3. Revisa nombre, apellido y teléfono; selecciona Validar cobertura, horario y medios.
4. Solicita aprobación solo con un agente de prueba coordinado en TU VERSO.
5. Confirma aceptación o rechazo comercial, el contador y cancelación.
6. Una vez aceptado, continúa al pago. Para efectivo envía el FORM sin generar cobro; para Yape/Plin solo con datos oficiales, recibo permitido y autorización del negocio.
7. Comprueba la respuesta comercial del segundo formulario y el estado en Mis pedidos.
8. Prueba pedidos programados, recuperación tras refrescar la página y pérdida de red.

**Cuidado:** Vite local llama al Integrador real. Una solicitud puede crear una interacción visible para el agente. No enviar pagos reales ni comprobantes ajenos para probar.

## Al terminar

```powershell
# detener Vite con Ctrl+C
npm run qa:disable
npm run dev
```

El archivo `.env.local` es ignorado por Git. La compra pública sigue deshabilitada por defecto mediante `VITE_B3_WEB_ORDER_ENABLED=false`. El modo QA no equivale a certificación E2E ni a pruebas de producción.
