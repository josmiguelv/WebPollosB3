# Protocolo de solicitudes de privacidad — Pollos B3

Responsable: INTEGRA B2G (CORPORACION INTEGRAL DE SERVICIOS Y BIENES S.A.C., RUC 20614767597). Canal: soporte@integra-b2g.com. Procedimiento manual aprobado; **no certificado hasta completar la prueba controlada**.

Plazos (DS 016-2024-JUS): acceso 20 días hábiles; rectificación, cancelación y oposición 10 días hábiles; prórroga única por plazo igual, justificada antes del vencimiento.

1. Registrar código interno, fecha, tipo y operador (sin datos personales en GitHub).
2. Verificar identidad de forma proporcional; nunca pedir contraseñas, OTP ni datos bancarios.
3. Identificar: Firebase (UID por correo), TU VERSO (contacto por teléfono, solo tenant Pollos B3), Integrador (`interaction_id`).
4. Revisar pedidos activos y retenciones por reclamo.
5. Firebase: eliminar usuario (no afecta la cuenta personal de Google).
6. Integrador: imágenes (`product_images`), encuestas, seguimientos/token FCM, pedidos programados y validaciones del usuario, en una transacción filtrada por tenant y app.
7. TU VERSO: contacto, conversaciones, mensajes, formularios y archivos en `/data`, filtrado por tenant, con revisión de un segundo operador.
8. Verificar ausencia de registros; responder al solicitante; cerrar el registro.

Cuentas inactivas: aviso informativo al día 75 y eliminación con este protocolo al día 90.
Prueba controlada: ver `Procedimientos_privacidad_PollosB3` (10 verificaciones). Pendiente de ejecución.
