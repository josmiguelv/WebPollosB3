> **Actualización 03/12/2026:** consultar [operación vigente](OPERACION_VIGENTE_20261203.md) para arquitectura, contratos actuales, QA y producción. El contenido siguiente conserva antecedentes históricos; las afirmaciones de integración pendiente, publicación inicial y ramas antiguas no describen necesariamente el estado actual. No usar instrucciones históricas para cambiar flags o contratos productivos.

# Pollos B3 — experiencia instalable PWA (Android/iPhone)

## Qué es

La web de Pollos B3 conserva sus páginas, Carta inmersiva, videos,
animaciones FLIP, carrito y checkout. **PWA** significa aplicación web
progresiva: se puede añadir a la pantalla de inicio y abrir sin la barra
normal del navegador. No es un APK ni sustituye la aplicación Android.


## Actualización del fondo real desde el kit suministrado

El kit ZIP proporcionado contiene el fondo `b3_splash_background.webp`
(941 × 1672) ya compuesto con asador, mascota, logotipo y destellos.
La web ahora usa su **versión optimizada para web**,
`client/public/brand/b3_splash_background.avif`, obtenida exclusivamente
de esa imagen, para no superponer el logo ni mostrar la imagen antigua
`splash-v9.webp`. La versión web conserva el encuadre y proporción
originales; el recurso AVIF tiene tamaño reducido para cargar rápido
en móviles. El contador de 1 a 100 % sigue siendo una animación propia
de la web; no altera el flujo de catálogo y compras.

## Splash adaptado de Android

- Se reutilizan el logo oficial `pollosb3-header-logo.png`, el recurso
  versionado `splash-v9.webp` y el icono nativo
  `b3_brand_launcher.png` del repositorio Android **solo en lectura**.
  Copias locales en `client/public/brand`:
  `android-header-logo.png`, `android-splash.webp` y
  `pwa-icon-{180,192,512}.png`.
- Marco de referencia Android de 941 × 1672, fondo `#100b08`,
  marca centrada, contador del 1 al 100 %, barra dorada,
  duración de 3 segundos (2,75 s + 0,25 s de salida).
- El HTML de Android actualmente menciona también
  `images/b3_splash_background.webp`, que **no está versionado** en
  la rama inspeccionada. Se usa la versión de arte Android que sí se
  encuentra en GitHub. Para reproducir el fondo exacto de un APK local
  que contenga otro archivo, habrá que aportar esa imagen original.
- No se cambiaron las transiciones de productos, historias, videos,
  Carta, carrito ni el diseño de las páginas.

## Instalación

En Android, publicar la web con **HTTPS** y abrirla en Chrome:
menú de tres puntos → **Instalar aplicación** o **Añadir a pantalla
de inicio**, según las opciones de Chrome.

En iPhone, abrirla en Safari y usar Compartir →
**Añadir a pantalla de inicio**. iOS controla la animación nativa de
apertura; una vez cargada la web aparece el splash web de B3.

El manifiesto está en `client/public/manifest.webmanifest`.
El worker `client/public/sw.js` almacena solo el shell y arte
público. Jamás debe almacenar formularios de pedido, datos de pago,
comprobantes, respuestas de TU VERSO, conversaciones ni configuración
de la API móvil. **Los pedidos requieren conexión al Integrador**.

La PWA debe servirse mediante una conexión segura HTTPS; localhost es
una excepción para desarrollo. El worker se registra **solo en build
de producción**, para evitar interferencias con Vite/HMR y las
pruebas de comercio QA.

## Revisión responsive

El diseño no se transforma en uno distinto. Se ajustaron únicamente:
áreas seguras de la barra superior y footer, tamaños táctiles mínimos
de 44–48 px, inputs de 16 px en iOS para evitar zoom accidental,
ancho de imágenes de resumen y prevención de desbordamiento a 320 px.

Comprobación automática estática:

```powershell
npm run check:static
npm run check
npm run build
npm run preview
```

La suite `scripts/qa-mobile-browser.mjs` ejecuta Chromium móvil
en 320, 360, 390, 430 y 768 px en GitHub Actions y conserva capturas
en el artefacto `pollos-b3-pwa-mobile-qa`. **No genera pedidos ni
pagos reales**: inspecciona la Carta y el checkout sin productos.

## Activación controlada

Para ensayar pedidos comerciales desde localhost con un agente
autorizado, usa `npm run qa:enable` + `npm run dev` como ya se
definió. No modifica el Integrador, TU VERSO ni Android.

La PWA **no habilita** automáticamente la compra real en producción:
`VITE_B3_WEB_ORDER_ENABLED=false` continúa por defecto. Antes de
publicar compras, se requiere QA E2E con el Integrador y el agente.
