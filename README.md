# Pollos B3 — Web oficial

Aplicación React/Vite de Pollos B3. La carta publicada, los productos, precios, locales, imágenes y videos proceden del Integrador autorizado. No se publican productos ni precios de muestra.

## Desarrollo y validación

- Node.js 22, npm install, npm run dev.
- Copiar .env.example a .env; no incluir credenciales en VITE_*.
- npm run check:static; npm run check; npm run build.
- Los pedidos reales están deshabilitados por defecto. Para QA autorizado consultar docs/QA_PEDIDOS_WEB_B3.md.

## Producción

- Rama principal: main. Dockerfile y nginx.conf; puerto 8080, /healthz. Ver docs/RAILWAY_DEPLOY_POLLOS_B3.md.
- VITE_B3_API_BASE_URL: https://integrador.integra-b2g.com.
- VITE_B3_USE_SAME_ORIGIN_PROXY=true con nginx. VITE_B3_CARTA_PILOT=true conserva el modo oficial de carta, splash y acceso a pedidos.
- VITE_B3_WEB_ORDER_ENABLED controla la habilitación de pedidos; conservar la configuración de producción.
- Configuración móvil GET /api/v1/mobile/config?appId=com.integrab2g.pollosb3&includeVideo=true. La respuesta válida sustituye productos y sedes, incluso cuando sus listas están vacías. No recuperar productos retirados de caché.
- Videos oficiales habilitados por producto, en contenedor 4:3; reproducción silenciosa, inline, visibilidad y respaldo con imagen oficial. Los videos e imágenes de productos se administran en el Integrador; no se incluyen duplicados locales.
- El service worker conserva únicamente recursos públicos de la interfaz; nunca pedidos, pagos ni comprobantes.
- Documentación técnica: docs/INTEGRACION_ADMINISTRADOR_Y_TUVERSO.md, docs/WEB_CHECKOUT_COTIZACION_20261130.md, docs/PWA_MOBILE_POLLOS_B3.md.

## Consolidación 2026-12-02

Base estable: 1465e6190fe12501e9563f6993b76aca33a2ae95. Se retiran recursos y componentes de muestra, se mantiene la navegación y compra vigente, y se adapta la validación del catálogo oficial. Historial de versiones disponible en Git. No modificar Android, Integrador ni TU VERSO desde este repositorio.
