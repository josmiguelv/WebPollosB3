# Pollos B3 — Google Play, matriz de cumplimiento PRELIMINAR (30/11/2026)

**NO CERTIFICADO. NO PUBLICAR TEXTOS NI REGISTRAR URLS EN PLAY CONSOLE TODAVÍA.**

Base revisada: Android \`release/pollos-b3-playstore-v1\` (solo lectura), archivos \`docs/PLAYSTORE_RELEASE.md\`, \`docs/DATA_SAFETY.md\`, \`docs/PRIVACY_POLICY_DRAFT.md\`, manifiesto y API. Fuente web: \`main\` al preparar rama \`feat/pollos-b3-privacy-account-deletion\`.

| Requisito | Estado | Evidencia / bloqueo |
|---|---|---|
| Política enlazada en Play y dentro de app | PENDIENTE | \`/privacidad\` implementada como borrador; URL producción no verificada; Android build requiere URL |
| Recurso web accesible sin instalar app | EN REVISIÓN | SPA legal excluida del redirect del piloto; requiere HTTP 200/HTTPS en dominio final |
| Solicitud de eliminación desde web | PARCIAL | \`mailto:soporte@integra-b2g.com\` abre correo, usuario lo envía; no hay registro automático |
| Eliminación in-app | PENDIENTE QA | Android release contempla enlaces \`B3_PRIVACY_POLICY_URL\` y \`B3_ACCOUNT_DELETION_URL\`; verificar experiencia en APK real |
| Eliminación asociada a cuenta | BLOQUEADO | No hay prueba de procedimiento aprobado Firebase/Integrador/TU VERSO |
| Identidad verificada | BLOQUEADO | Verificación manual propuesta, no probada |
| Datos y proveedores exactos | REVISIÓN | Inventario Android documental, auditar SDKs y backend |
| Tratamientos/países/transferencias | BLOQUEADO | Sin confirmación contractual / hosting |
| Responsable legal | BLOQUEADO | INTEGRA B2G publicador confirmado ≠ responsable de todos los datos |
| Conservación y excepciones | BLOQUEADO | Plazos desconocidos / sin aprobación legal |
| Privacidad HTML no PDF | IMPLEMENTADO EN RAMA | Página React accesible por ruta |
| Enlaces footer en toda la web | IMPLEMENTADO EN RAMA | Vínculos en footer actual, sin modificar la Carta |
| Cifrado HTTPS de producción | PENDIENTE | HTTPS requerido; no probado en dominio final |
| Validación de formulario | IMPLEMENTADO EN RAMA | Inputs limitados, campos mínimos y correo válido |
| Captura de PII en backend | NO APLICA A MAILTO | No servidor ni base de datos de solicitudes en esta rama; el email se entrega al usuario |
| Rate limiting, CSRF, SQLi y API auth | NO APLICA A MAILTO; PENDIENTE PARA FUTURA API | No endpoint propio, sin SQL. Infraestructura de correo requiere controles reales |
| Antispam, notificación de buzón | PENDIENTE | Validar con personal de soporte, filtros y acceso |
| Código de solicitud/acuse | BLOQUEADO | Solo asignar después de recepción verificada |
| Test envío, persistencia, notificación | PENDIENTE PRUEBA AUTORIZADA | No enviar emails ni borrar cuentas en desarrollo |
| Data Safety consistente | PENDIENTE | Revisar manifest fusionado, Firebase SDKs, app y transferencias |
| Accesibilidad y dispositivos | PARCIAL | HTML/CSS responsive; QA físico Android/iPhone aún no realizado |
| Compilación y no regresión | PENDIENTE CI | Validar en PR y pruebas locales |

## Fuentes oficiales
- https://support.google.com/googleplay/android-developer/answer/10144311 (datos personales)
- https://support.google.com/googleplay/android-developer/answer/13327111 (recurso web y eliminación)
- https://support.google.com/googleplay/android-developer/answer/10787469 (Data Safety)
- https://www.gob.pe/institucion/anpd/campañas/128319-nuevo-reglamento-de-proteccion-de-datos-personales
- https://www.gob.pe/9270-que-son-los-derechos-arco

## Liberación
Solo fusionar a main y desplegar con aprobación explícita cuando:
1. Razón social/RUC/domicilio del responsable real confirmados.
2. Política, datos, transferencias y plazos revisados legalmente.
3. Recepción de solicitudes y borrado operacional realmente implementados, probados sin cuentas reales.
4. HTTPS final y rutas comprobadas en red pública sin login, tanto Play como Android release.
5. Copy/consentimiento de marketing y SDKs concordante con Data Safety.
6. Responsables de acceso al buzón designados y protocolo de auditoría seguro aprobado.
