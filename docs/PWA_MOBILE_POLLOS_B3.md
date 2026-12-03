# PWA vigente

PWA instalable por HTTPS; no es APK. Android Chrome: Instalar aplicación/Añadir a pantalla de inicio. iOS Safari: Compartir > Añadir a pantalla de inicio. El navegador controla el diálogo y origen mostrado.

Manifest: client/public/manifest.webmanifest, name y short_name Pollos B3, id/start_url /carta, scope /, standalone, iconos 192/512. Splash y marca en client/public/brand; conservar recursos oficiales y animaciones. No utilizar fotos externas como productos reales. La fuente de multimedia comercial es Integrador, no redes sociales.

Worker client/public/sw.js: navegación red primero, assets Vite cache-first, branding red primero con fallback. Omite Range, Authorization, solicitudes externas y assets con query. No guardar API de pedidos, comprobantes o conversaciones en Cache Storage. El chat usa IndexedDB separado; sesiones locales contienen datos privados y requieren política de retención. Pedidos requieren conexión. No hay Web Push certificado.

Validar instalación, actualización, recarga, offline/online, imágenes y video, y tamaños 320–768 px. Consultar [QA](QA_PEDIDOS_WEB_B3.md). No alterar splash ni reproducción sin pruebas.
