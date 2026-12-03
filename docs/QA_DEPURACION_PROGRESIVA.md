> **Actualización 03/12/2026:** consultar [operación vigente](OPERACION_VIGENTE_20261203.md) para arquitectura, contratos actuales, QA y producción. El contenido siguiente conserva antecedentes históricos; las afirmaciones de integración pendiente, publicación inicial y ramas antiguas no describen necesariamente el estado actual. No usar instrucciones históricas para cambiar flags o contratos productivos.

# QA de depuración progresiva — Pollos B3
Fecha: 2026-12-02. Base estable: 8e0056b67af29630e5f77b8de0f70a2d7a3850c0.
Rama: qa/b3-cleanup-progressive-20261202.

## Fase 1
Retira exclusivamente el video editorial antiguo, sus cinco archivos de media, el CSS exclusivo, el componente y la maqueta estática. El video dinámico de producto, su fallback, la API, el catálogo, los precios, el carrito y el service worker no cambian. Las fotografías asociadas al catálogo de desarrollo se conservan hasta una segunda fase independiente. Se comprobó que products.every(...) devuelve true incluso con una lista vacía; el video editorial podía aparecer durante la carga o una ausencia de productos. Esto no demuestra la causa de la incidencia anterior.

## Puerta de publicación obligatoria
No fusionar main ni desplegar producción hasta contar con todas las pruebas ejecutadas y aprobadas, incluida la prueba Chromium de un build de producción. Ejecutar en una copia aislada, con Node 22 y npm:
```powershell
git clone --branch qa/b3-cleanup-progressive-20261202 https://github.com/josmiguelv/WebPollosB3.git WebPollosB3-QA
cd WebPollosB3-QA
npm install
npm run check:static
npm run check
$env:VITE_B3_ENABLE_DESIGN_PREVIEW="false"
$env:VITE_B3_CARTA_PILOT="true"
$env:VITE_B3_WEB_ORDER_ENABLED="false"
$env:VITE_B3_QA_COMMERCE="false"
$env:VITE_B3_USE_SAME_ORIGIN_PROXY="true"
$env:VITE_B3_PUBLIC_CATALOG_URL=""
npm run build
npm install --no-save --package-lock=false playwright
npx playwright install chromium
npm run preview
```
En otra terminal, en el mismo directorio:
```powershell
node scripts/qa-cleanup-browser.mjs
```
La prueba intercepta la API con datos sintéticos, bloquea escrituras y solicitudes externas y verifica carga con catálogo válido, vacío y con fallo HTTP, fallback de MP4, recomendados, carrito y ausencia de excepciones JS. No crea pedidos. Esta prueba no verifica el streaming exitoso con un video real ni la caché PWA (serviceWorkers bloqueado). Antes de fusionar se debe validar también video real autorizado, recarga con y sin service worker, navegación en móvil, pedido simulado sin envío y comparar red y errores con la base estable. Si falla cualquier prueba, no fusionar. Conservar las referencias de rollback.

## Próximas fases independientes
2. Catálogo de demostración, sus imágenes y estilos (no quitar validaciones de compra).
3. Optimización de solicitudes, videos, imágenes, caché y dependencias por separado. Medir antes y después.
4. Validar nuevamente en navegador; publicar solo tras autorización y pruebas.

## Estado
Fase 1 preparada en GitHub. No se ha ejecutado el build ni el navegador de esta rama desde el entorno del asistente. No modificar servicios Railway ni main en esta etapa.
