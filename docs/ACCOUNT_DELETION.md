# Pollos B3 — Eliminación de cuenta y datos

**Estado:** IMPLEMENTACIÓN PARA REVISIÓN; no declarar publicado, recibido ni completado sin prueba real.

## Recursos y arquitectura
- Página: \`/eliminar-cuenta\`; objetivo futuro: \`https://pollosb3.com/eliminar-cuenta\`.
- Código: \`client/src/pages/LegalPages.tsx\`; sin infraestructura nueva, reutiliza React/Vite, cabecera, pie, fuentes y colores.
- Formularios: React HTML estándar con validación de correo, teléfono opcional, máximos de longitud, casilla voluntaria, observaciones opcionales y selectores de modalidad/solicitud.
- **Transporte actual:** \`mailto:soporte@integra-b2g.com\`; prepara asunto y cuerpo en el dispositivo del solicitante. La persona debe confirmar el envío desde su programa de correo.
- La página **NO** hace POST, NO crea tickets, NO certifica recepción y NO genera códigos de expediente. El enlace de mailto es un canal de contacto aceptado como opción por Google Play, condicionado a que el buzón y la gestión real funcionen.
- Alternativa accesible: correo directo a soporte. Ningún formulario publica PII en una URL HTTPS, consulta SQL o almacenamiento web.
- Nunca usar la cuenta de soporte con acceso abierto o buzón público para terceros no autorizados.

## Datos solicitados al usuario
Tipo de ejercicio (cuenta/datos/consulta), acceso (Google, teléfono, invitado, desconocido), correo de respuesta, nombre y teléfono opcionales y comentarios opcionales. La casilla afirma voluntad de solicitar, no renuncia a derechos. No pedir contraseñas, códigos, documentos de identidad completos, tarjetas o justificantes innecesarios.

## Verificación de identidad y borrado
El **correo enviado** no acredita automáticamente titularidad ni autoriza un borrado irreversible. La atención manual necesita verificación proporcional sin enumerar cuentas, con mayor cuidado si el acceso es por teléfono sin SMS.
1. Personal autorizado verifica que el email efectivamente llegó; asigna un código real en su registro interno controlado y confirma la recepción sin divulgar si existe cuenta.
2. Solicita verificación proporcional por medio seguro; para Google aprovechar mecanismos oficiales y comprobación de titularidad (sin pedir credenciales). Invitados y teléfono: pruebas contextuales mínimas, no confiar solo en el número.
3. Determina tratamientos y entidades. Un pedido puede requerir protección temporal de derechos u obligaciones tributarias.
4. Equipo autorizado coordina Firebase Auth (cuenta/sesión), Integrador (cliente, pedidos, pagos, comprobantes, imágenes, tokens), TU VERSO (contactos, interacciones, mensajes, adjuntos) y otras fuentes pertinentes. **No eliminar información de terceros**.
5. Ejecuta acciones después de autorizaciones y registra resultados; restaura/protege correctamente la integridad de pedidos y los períodos retenidos.
6. Notifica al titular, explica retenciones justificadas y cierra caso. El personal nunca afirma eliminación por el solo hecho de recibir correo.

## Requisitos para un futuro backend opcional
No hay actualmente un backend de privacidad en WebPollosB3. Si se necesita formulario con registro directo y número de solicitud automático, **no** reutilizar APIs móviles no diseñadas para ese fin. Aprobar primero endpoint autenticado y protegido, almacenamiento cifrado/seguro, verificación de email, rate limiting, antispam, idempotencia, estado, auditoría, notificación de recepción y recuperación. WebPollosB3 no fue autorizado a modificar el Integrador.

**Contrato propuesto, NO IMPLEMENTADO**:
POST \`/api/privacy/requests\` → \`{type, accountKind, email, phone?, name?, note?, confirmation, idempotencyKey}\`; responder código, marca temporal y estado solo tras persistencia verificada. Las validaciones del backend y la privacidad del almacenamiento deben diseñarse/aprobarse antes de permitirlo.

## Pendientes críticos
- Confirmar que \`soporte@integra-b2g.com\` recibe correos y que existen responsables y horario/organización para atenderlos.
- Definir el canal seguro de verificación de identidad; registrar solicitudes en un gestor interno autorizado.
- Aprobar responsable de datos y proceso con Pollos B3.
- Definir retención legal por categoría y ejecución de supresión en sistemas autorizados.
- Probar recepción de un mensaje de prueba autorizado y respuesta; no abrir tickets automáticos que no existen.
- Probar URL HTTPS final, acceso sin app, web en dispositivos reales y correspondencia con Play Console.
