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
Registro histórico de fase 1; las fases posteriores y la publicación están documentadas al final.

## Actualización de depuración QA — 03/12/2026

| Commit | Cambio | Railway QA |
|---|---|---|
| `b8a39ea` | Observaciones de pedidos programados: transmisión desde UI a preparación y formularios | SUCCESS; usuario confirma funcionamiento |
| `de19496` | Retiro de catálogo, precios y fotos externas de demostración; destacado según catálogo publicado | SUCCESS |
| `ee4cd6c` | Retiro de flag de preview, función obsoleta y túnel fijo; mantener controles de pedidos | SUCCESS |
| `b301a9e` | Preservar acceso directo a /pedidos en arranque piloto | SUCCESS |
| `a29a33b` | Retiro de 10 reglas CSS de hero referencial | SUCCESS |

Alcance exclusivamente Web QA. Producción, Android, Integrador, Administrador y TU VERSO sin cambios. La revisión posterior del archivo de configuración oficial, revisión 64, confirmó 12 productos con video habilitado y ninguna referencia a public/menu. Se eliminaron las 14 fotografías locales y sus estilos exclusivos en `46c184a` (1.614.420 bytes de recursos estáticos). Railway QA: SUCCESS, despliegue `1d78e4de-b5ad-4a93-a4fc-680d58da3242`. No se verificaron individualmente los pedidos históricos; conservar el commit anterior como recuperación. No se ha medido ahorro de tráfico por visita. Se conservan rutas comerciales alternativas porque el flag de piloto todavía las habilita. La certificación de navegador y PWA sigue pendiente; SUCCESS acredita compilación y pruebas de Docker, no una prueba integral real. No publicar sin autorización.

### Cierre técnico de limpieza
Etapas 1–8 ejecutadas en QA con conservación de rutas alternativas y recursos oficiales. Etapa 9 aceptada manualmente por el usuario; Chromium independiente pendiente.

## Aceptación funcional del usuario — 03/12/2026
El usuario confirma expresamente las 12 pruebas funcionales de QA: splash, multimedia, orden de precios, recomendados y carrito, recojo, delivery, pagos, observaciones y referencias, chat e imágenes, historial y estados, encuesta e instalación PWA. Aceptación manual reportada por el usuario; no equivale a ejecución independiente del script Chromium ni a auditoría individual de pedidos históricos. Producción autorizada posteriormente y publicada mediante PR #8.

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
