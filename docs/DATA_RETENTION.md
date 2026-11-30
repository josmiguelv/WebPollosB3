# Pollos B3 — Matriz de conservación (pendiente de aprobación)

**No inventar plazos.** La política pública no anuncia períodos que todavía no tienen aprobación y evidencia operativa.

| Conjunto | Sistema a verificar | Fin/causa | Plazo aprobado | Decisión de supresión |
|---|---|---|---|---|
| Google/Firebase Auth, identidad | Firebase | Identificación / inicio de sesión | **PENDIENTE** | Eliminar cuenta y revocar acceso al verificar |
| Datos locales de perfil | Android | Personalización y solicitudes | **PENDIENTE** | Diferenciar borrado local y remoto |
| Direcciones y contactos | Android, Integrador, conversaciones según FORM | Despacho / preferencias | **PENDIENTE** | Revisar pedidos pendientes y retención |
| Pedidos, importes, modalidad | Integrador, Android, TU VERSO | Servicio, pagos, prueba de operación | **PENDIENTE** | Evaluar obligaciones tributarias |
| Comprobantes e imágenes | Integrador y TU VERSO | Revisión de pago/atención | **PENDIENTE** | Borrar conforme a obligación y autorización |
| Mensajes/chat/adjuntos | TU VERSO, Integrador y móvil | Atención / resolución | **PENDIENTE** | Retirar por identificador tras prueba de titularidad |
| Encuestas/comentarios | Integrador y dispositivo | Mejora de servicio | **PENDIENTE** | Revisar disociación/borrado |
| FCM y preferencias marketing | Firebase, Integrador, Android | Notificaciones | **PENDIENTE** | Desactivar y revocar tokens cuando proceda |
| Logs técnicos | Cada sistema/proveedor | Diagnóstico y seguridad | **PENDIENTE** | Minimizar PII y controlar acceso |
| Respaldos | Alojamiento/proveedores reales | Continuidad/recuperación | **PENDIENTE** | Definir política de expiración y restauración |
| Expedientes de privacidad | Buzón y registro autorizado | Acreditación de derechos | **PENDIENTE** | Restringir acceso y plazo |

## Aprobaciones requeridas
Confirmar obligaciones peruanas reales por tipo de registro, fecha de inicio del cómputo, fundamento legal, responsables, país de almacenamiento, política de respaldos y capacidad técnica de purga. El abogado del titular debe aprobar plazos, comunicaciones y excepciones. No asumir que el borrado local equivale a eliminación en Firebase, Integrador o TU VERSO.

**Fuente regulatoria:** Ley 29733; DS 016-2024-JUS vigente desde 31/03/2025. Play Console exige explicar retención legítima si se conserva información tras eliminar una cuenta.
