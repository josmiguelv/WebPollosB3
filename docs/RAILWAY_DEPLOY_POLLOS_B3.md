# Railway — operación y publicación

Proyecto Pollos-B3-Web; servicios QA y producción independientes. QA: qa/b3-cleanup-progressive-20261202; producción: main. Dockerfile raíz: Node 22 Alpine, npm install, check:static, check, build; Nginx 1.27, puerto 8080, /healthz. Proxy mismo origen para configuración, API móvil e imágenes. /healthz no certifica comercio.

Variables de compilación declaradas en Dockerfile: VITE_B3_API_BASE_URL, VITE_B3_CARTA_PILOT, VITE_B3_WEB_ORDER_ENABLED, VITE_B3_USE_SAME_ORIGIN_PROXY, VITE_B3_QA_COMMERCE, VITE_B3_GEOAPIFY_KEY y VITE_B3_INSTAGRAM_URL/TIKTOK_URL/FACEBOOK_URL (cada una con prefijo VITE_B3_). Son públicas, no secretos. Valores por defecto no equivalen a configuración efectiva. No cambiar variables, DNS o flags productivos sin autorización. No activar QA local en Railway.

## Publicar
1. Verificar SHA y SUCCESS de QA, pruebas autorizadas y regresión.
2. Conservar SHA/despliegue productivo anterior. PR a main con SHA esperado, verificar contenido.
3. Confirmar SUCCESS del nuevo despliegue y SHA exacto. Si falla, detener y diagnosticar; rollback autorizado.
4. Smoke test de solo lectura: /healthz, /carta, /pedidos, /manifest.webmanifest, /sw.js y /b3-mobile-config?appId=com.integrab2g.pollosb3. Revisar catálogo y PWA; no crear pedidos reales sin coordinación.

Producción https://www.pollosb3.com/carta; QA https://pollos-b3-web-qa-production.up.railway.app/carta. Ver [registro de publicación](RELEASE.md). No crear páginas legales ficticias: verificar contenido y rutas reales antes de declararlas disponibles.
