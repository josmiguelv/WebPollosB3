# Conservación Pollos B3 — política aprobada

Aprobada por el responsable del proyecto (INTEGRA B2G). Aplica solo al tenant y app `com.integrab2g.pollosb3`. Ejecución mediante procedimientos manuales de INTEGRA B2G (ver `PRIVACY_REQUEST_WORKFLOW.md` y procedimientos operativos). Sin eliminación automática. Excepciones temporales por reclamo, controversia u obligación legal (registro de retenciones fuera de GitHub).

| Dato | Plazo aprobado | Sistema | Mecanismo | Estado de implementación |
|---|---|---|---|---|
| Imágenes de transferencias Yape/Plin | 30 días desde recepción | Integrador (`product_images` + `mobile_payment_receipt_images`) | SQL validado, ejecución manual | Manual (INTEGRA B2G); automatización fuera de alcance |
| Imágenes del chat | 30 días desde recepción | Integrador (`mobile_chat_images`); TU VERSO `/data` | SQL manual | Manual (INTEGRA B2G); automatización fuera de alcance |
| Conversaciones | 60 días desde cierre | TU VERSO | SQL manual (retención nativa no activada) | Manual (INTEGRA B2G); automatización fuera de alcance |
| Pedidos | 90 días desde finalización | Integrador | SQL manual (solo estados terminales) | Manual (INTEGRA B2G); automatización fuera de alcance |
| Encuestas identificables | 90 días desde recepción | Integrador (`mobile_order_surveys`) | SQL manual | Manual (INTEGRA B2G); automatización fuera de alcance |
| Cuentas inactivas | Aviso día 75; eliminación día 90 | Firebase Authentication | Revisión manual en consola | Manual (INTEGRA B2G); automatización fuera de alcance |
| Estadísticas anonimizadas | Largo plazo | — | No existe almacén anónimo | Tratamiento independiente |
| Auditoría de acceso | Plazo legal (DS 016-2024-JUS art. 46.3) | TU VERSO `AuditLog`, Integrador `admin_audit` | Sin purga | Activo (cobertura parcial) |
| Copias de seguridad | — | Railway | No configuradas | Tratamiento independiente (DS 016-2024-JUS art. 51.1) |
| Logs de plataforma | 7 días | Railway (plan Hobby) | Automático | Activo |

Historial: la versión del 03/12/2026 era una propuesta interna (perfil inactivo 12 meses, conversación 180 + 30, multimedia 90 + 30, pedidos 12 meses, logs 90, backups 30) y no representó configuración activa.
