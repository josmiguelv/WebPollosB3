# Seguridad y privacidad técnica

No es política legal pública ni certificación de cumplimiento. Datos de invitado, teléfono, dirección, referencia, observaciones, mensajes y claves de pedido son privados. No incluirlos en logs, capturas, Git, analítica o parámetros públicos. Usar HTTPS, UUID y claves de acceso por pedido. VITE_* son visibles en bundle; nunca secretos. Proxy sin credenciales administrativas. No modificar autorización del backend.

| Almacenamiento | Contenido / límites |
|---|---|
| sessionStorage | b3-web-commerce-session-v1, b3-web-anon-identifier-v1, b3-web-completed-orders-v1; sesión, identificador y pedidos; activos conservados, hasta 15 cerrados sin pendientes |
| IndexedDB b3-chat-media/images | blobs de imágenes enviadas; lectura agrupada, conexiones cerradas; retención no definida por esta revisión |
| Cache Storage | shell y arte público; no API, comprobantes ni chat; Range/Authorization y query de assets excluidos |

Comprobantes JPEG/PNG/WebP hasta 4 MiB; URL firmada validada por origen, ruta UUID y firma. Chat hasta 5 MiB; no mezclar con comprobantes. No divulgar URLs firmadas. No afirmar que almacenamiento local equivale a cifrado. No borrar sesiones activas ni blobs sin evaluar recuperación. No hay cuenta web autenticada ni historial multidispositivo certificado. Geoapify opcional: restringir clave pública por origen/cuota; GPS voluntario, cotización backend. Pendientes: retención y borrado verificables, revisión legal peruana, CSP y auditoría de dependencias. Las rutas /privacidad y /eliminar-cuenta se sirven como HTML independiente mediante Nginx y se excluyen del caché PWA. El contenido sigue en revisión legal; validar responsable, retención y recepción efectiva del correo antes de registrar en Google Play.
