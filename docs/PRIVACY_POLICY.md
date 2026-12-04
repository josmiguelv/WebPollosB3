# Pollos B3 — Política de privacidad, revisión legal 0.1

**Estado:** BORRADOR NO APROBADO / NO PUBLICAR COMO DEFINITIVO. Fecha de preparación: 30/11/2026. **No tiene fecha de entrada en vigor** hasta aprobación del responsable. Implementación visible en \`client/src/pages/LegalPages.tsx\`, ruta \`/privacidad\` solo en la rama de revisión.

## Identificación
- Aplicación y servicio: Pollos B3, Perú.
- Publicador/desarrollador confirmado: **INTEGRA B2G**, CORPORACION INTEGRAL DE SERVICIOS Y BIENES S.A.C., RUC 20614767597.
- Soporte comunicado: **soporte@integra-b2g.com**; validar atención por equipo autorizado.
- **RESPONSABLE DEL TRATAMIENTO PENDIENTE**: denominación legal y RUC del operador de Pollos B3, domicilio legal y roles entre Pollos B3 e INTEGRA B2G. No presumir que el desarrollador sea titular de todas las bases de datos.
- URL objetivo: \`https://pollosb3.com/privacidad\`; no verificada como desplegada.

## Datos y operaciones observados en Android release
Referencia leída sin modificaciones: \`josmiguelv/Aplicacion-Mobil\`, \`release/pollos-b3-playstore-v1\`, \`docs/DATA_SAFETY.md\`, \`docs/PRIVACY_POLICY_DRAFT.md\`, \`app/src/main/AndroidManifest.xml\`, \`MainActivity.java\`, \`app/src/main/assets/app.js\` y \`docs/INTEGRADOR_API.md\`.

| Categoría | Tratamiento observado / condición | Destino |
|---|---|---|
| Perfil y contacto | Nombres, apellidos, teléfono, correo e información opcional del perfil/pedido; DNI y nacimiento requieren trazado y validación por recorrido | Datos de pantalla/local y, según campos enviados, Integrador y TU VERSO |
| Pedido/entrega | Productos, cantidades, modalidad, local, dirección, distrito, referencia, estado; ubicación opcional cuando se usa | Android; pedidos/cotización al Integrador y conversación a TU VERSO |
| Cuenta Google | Google Credential Manager y Firebase Authentication; no solicitar claves de Google en web | Google/Firebase; metadatos de identidad en Android |
| Pagos | Yape, Plin, efectivo según configuración; imagen de comprobante enviada por usuario para revisión | Integrador y agentes autorizados; no afirmar procesamiento directo de tarjetas |
| Chat e imágenes | TEXT y fotos en ambas direcciones para atención de interacciones | Integrador y TU VERSO |
| Notificaciones | Token FCM, permisos, notificaciones personales y comerciales según sus opciones | Android, Firebase y servicios asociados |
| Encuestas y preferencias | Respuestas opcionales, favoritos, direcciones e historial local | El almacenamiento local no equivale al remoto |
| Telemetría | Logs, errores técnicos y SDKs | Inventario adicional requerido; **no asumir** Crashlytics ni publicidad |

Se distinguen datos exclusivamente locales de los enviados a servicios. La clasificación final **collected/shared** depende de pruebas y contratos. No afirmar que todos los datos mencionados se recopilan en todos los flujos.

## Finalidades y base jurídica
- Necesarias a gestionar pedidos, recojo, delivery, disponibilidad, recepción de pagos y comprobantes, comunicación y seguimiento.
- Autenticación Google opcional y notificaciones operativas.
- Encuestas voluntarias y promociones únicamente conforme a las opciones de consentimiento/permiso verificadas.
- Ejercicio de derechos y medidas de seguridad.
- Base jurídica y avisos de consentimiento: aprobación del responsable para cada categoría (no inventar).

## Permisos
Manifiesto fuente: INTERNET, VIBRATE, POST_NOTIFICATIONS, ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION. No aparece ACCESS_BACKGROUND_LOCATION en el manifiesto fuente; **validar manifiesto fusionado** antes de afirmar ausencia técnica absoluta de acceso en segundo plano. Dirección manual como alternativa. Android puede transmitir coordenadas al Integrador para cotización; auditar geocodificación concreta.

## Servicios, transferencias, seguridad
Integrador de INTEGRA B2G, TU VERSO (MOBILE_APP), Google Firebase Authentication/Cloud Messaging, alojamiento y proveedores adicionales a inventariar. Países, responsables, subencargados y transferencias internacionales **pendientes**. Código cliente usa HTTPS y mecanismos de autorización; confirmar seguridad real del backend, protección de sesiones, archivos y registros de auditoría. No prometer cifrado en reposo ni protección infalible sin pruebas.

## Conservación y derechos
Consultar \`docs/DATA_RETENTION.md\`. No hay plazos concretos aprobados para perfiles, pedidos, comprobantes, imágenes, chat, encuestas, logs y backups. Identificar retención tributaria y regulatoria aplicable por el asesor legal. Ley N.° 29733 y DS N.° 016-2024-JUS (vigente desde 31/03/2025): informar derechos y procedimiento ante el responsable y la ANPD. 
- Ruta de eliminación: \`/eliminar-cuenta\`, sin iniciar sesión, con canal de correo iniciado por el usuario.
- Borrar datos locales o desinstalar no suprime datos remotos.
- No reclamar recepción de solicitud por la web al no existir backend.
- La política aprobada debe indicar fecha de vigencia, versión y actualización en todas las páginas.

## Fuentes oficiales
Google Play: https://support.google.com/googleplay/android-developer/answer/10144311
Google Play eliminación: https://support.google.com/googleplay/android-developer/answer/13327111
Google Play Data Safety: https://support.google.com/googleplay/android-developer/answer/10787469
MINJUSDH: https://www.gob.pe/institucion/anpd/campañas/128319-nuevo-reglamento-de-proteccion-de-datos-personales
ANPD: https://www.gob.pe/9270-que-son-los-derechos-arco
Reglamento: https://www.gob.pe/institucion/smv/normas-legales/6426760-016-2024-jus

**Aprobación necesaria:** titular de Pollos B3 y responsable legal/privacidad de INTEGRA B2G, sobre los hechos, consentimientos, destinatarios, inventario, jurisdicción y conservación.
