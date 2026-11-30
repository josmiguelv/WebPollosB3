# Pollos B3 — Procedimiento de solicitudes de privacidad (manual, propuesto)

> **Este es un procedimiento operativo propuesto. No hay evidencia de que ya funcione en soporte.** No ejecutar eliminaciones reales sin autorización, verificación y trazabilidad.

## Canal y responsabilidad
1. Titular abre \`/eliminar-cuenta\`, completa la información mínima y elige **Enviar solicitud**.
2. Se abre su cliente de correo con el asunto \`[POLLOS B3] Solicitud de privacidad y eliminación de cuenta\`. La página NO envía por sí sola. El titular comprueba destinatario \`soporte@integra-b2g.com\` y pulsa ENVIAR. Si no tiene app de email, usa el correo directo.
3. Equipo autorizado de INTEGRA B2G comprueba recepción efectiva y registra una solicitud real en el sistema interno aprobado (no en GitHub, log web ni URL pública). Evitar transferir textos completos por mensajería no autorizada.
4. Asignar código único **después de la recepción comprobada**, fecha UTC y zona Lima, canal, tipo, contacto de respuesta, estado RECIBIDA y responsable. No duplicar si identificador/correlación coinciden. El código **no** implica que la identidad haya sido verificada.
5. Confirmar recepción sin dar pistas de existencia de cuenta ajena. Solicitar evidencia proporcionada por canal seguro, proporcional según Google / invitado / teléfono. Estados sugeridos: RECIBIDA, PENDIENTE_DE_VERIFICACION, VERIFICADA, EN_PROCESO, COMPLETADA, RECHAZADA_JUSTIFICADA.
6. Responsable del tratamiento valida alcance, retención legal, vinculación de cuentas y decisión de supresión. Auditoría de aprobaciones. Escalar a administradores autorizados en Firebase, Integrador, TU VERSO y servicios auxiliares; no compartir llaves S2S.
7. Registrar evidencias mínimas y resultado por sistema, excepciones justificadas y fecha. Informar al titular de supresiones y retenciones justificadas con un canal verificado.

## Matriz RACI provisional
- **Responsable legal de Pollos B3:** pendiente de identificar; autoriza alcance/bases/retención.
- **INTEGRA B2G:** publicador/desarrollador confirmado, buzón propuesto; sus funciones de atención y seguridad requieren designación formal.
- **Administrador Firebase:** ejecuta cambios autorizados en cuenta Google/Firebase.
- **Administrador Integrador:** ejecuta supresión/anonimización autorizada de datos propios, historial, comprobantes, tokens.
- **Administrador TU VERSO:** revisa contactos, interacciones, medios y retención.
- **Revisor legal:** evalúa bloqueos por normas tributarias, regulatorias y otros fundamentos.

## Seguridad
- No considerar nombre/teléfono/correo escrito como prueba suficiente de titularidad.
- Jamás pedir contraseña de Google, OTP de correo ajeno, claves bancarias, tarjetas ni fotos de documentos completos sin fundamento.
- Acceso mínimo a buzón y expedientes; revisión de permisos, MFA y auditoría.
- No usar la web estática como repositorio de datos de titulares.
- Documentar medidas antispam que provea el correo corporativo; **no atribuirle rate limiting propio a la web**.
- No afirmar idempotencia, registro de servidor o alertas automatizadas en el formulario de correo.
- En ausencia de entrega real de correo, conservar posibilidad de contacto directo sin acuse ficticio.

## Validación antes de Play
Utilizar exclusivamente cuenta/persona ficticia de pruebas autorizadas. Comprobar formulario y correo prellenado, envío desde app real de correo, **recepción en buzón por personal autorizado**, código asignado, verificación, decisiones y comunicación. No borrar datos reales. Registrar resultado/fecha/evidencia sin PII.
