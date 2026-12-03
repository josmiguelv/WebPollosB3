# Registro de publicación y recuperación
## Publicación estable — 03/12/2026
- PR #8 fusionado: https://github.com/josmiguelv/WebPollosB3/pull/8 (27 commits, 47 archivos).
- SHA productivo `55a22b042a263665f8ffd07f429610585c4491ee`; SHA QA `efcb3596af97c84eacd46c4367c487f23172eaf4`; ambos árboles idénticos `2a30577e976380f151f1ea1f45d46c57277e3438`.
- Railway producción `f5d10b4b-2c26-4e97-bb7d-0b8f7aa3ea65`: SUCCESS confirmado 10:51:31 Perú. URL https://www.pollosb3.com/carta.
- Recuperación: SHA `b42772616c7405ff5d136e2a609fac452e91598c`, despliegue `561ef056-091a-4aa4-a4e5-a0b874a91134`. Rollback solo autorizado.
- Aceptación: 12/12 pruebas manuales reportadas por el usuario en QA; sin ejecución independiente de Chromium ni smoke test productivo desde el asistente. No se crearon pedidos reales para verificar publicación.
- Catálogo oficial observado revisión 64: 12 productos, 12 videos habilitados, sin referencias a /menu/; 14 fotografías retiradas, 1.614.420 bytes menos de recursos estáticos. No equivale a ahorro medido de tráfico. No se verificaron pedidos históricos individualmente.
- Optimización: polling condicionado y exclusión por clave, lectura agrupada IndexedDB, caché PWA con exclusión Range/Authorization, retiro de datos demo y CSS exclusivo, acceso directo /pedidos, observaciones programadas. Mantener contratos y recursos oficiales.
- Pendientes no bloqueantes de la aceptación manual: lockfile reproducible, auditoría de dependencias, medición LCP/tráfico/memoria, Chromium independiente, retención de chat y carreras de polling. No cambiar versiones ni contratos sin QA.
- Alcance solo Web. Android, Integrador, Administrador, TU VERSO, DNS, variables Railway y bases de datos sin modificaciones en esta publicación.

Último despliegue exclusivamente documental anterior a esta consolidación: b1d71b535320c46dab6e735bf5926ae42d2d9c46, Railway ea712ac8-f706-4759-bd9e-18c0d6d733b0 SUCCESS. El historial detallado anterior permanece en Git.
