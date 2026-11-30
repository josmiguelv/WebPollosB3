# Pollos B3 — Web premium interactiva (v2, fase visual)

Web original de **Pollos B3**, diseñada como canal comercial propio para móviles, tablets y escritorio, con identidad oficial (rojo #FE1601 obtenido del archivo de marca, blanco puro, negro, Montserrat y DM Sans). Proyecto React 19 + TypeScript + Vite. No utiliza temas ni constructores de sitios.

## Navegación comercial v1.1.0

Esta versión convierte el prototipo de una sola página en una **web comercial multipágina tipo SPA**, sin recargas completas y sin plantillas WordPress. El carrito, la modalidad de entrega y el widget de atención conservan su estado mientras se navega.

Rutas implementadas:

| Ruta | Función |
| --- | --- |
| `/` | Home editorial animado con historias, recomendador y destacados |
| `/carta` | Carta completa con categorías, buscador, fichas FLIP y canvas si hay recursos |
| `/combos` | Constructor interactivo de tres pasos |
| `/promociones` | Página comercial vinculable al contenido real del administrador |
| `/locales` | Locales y selector de recojo o entrega |
| `/carrito` | Edición de carrito persistente y resumen |
| `/checkout` | Flujo visual de modalidad y datos, **sin confirmar pagos ni pedidos** |
| `/pedidos` | Diseño del futuro seguimiento real desde el backend |
| `/mi-cuenta` | Diseño de la futura experiencia de cuenta y recompra |
| `/nosotros` | Presentación institucional sin inventar hechos del negocio |
| `/ayuda` | Acceso a atención WEB de TU VERSO cuando esté habilitada |

El frontend conserva las animaciones de la v1 visual, incluida intro (1,9 s), historias (4,5 s), transición FLIP, canvas rotatorio condicionado a recursos oficiales, recomendador, efecto de agregado al carrito y constructor de combos. En las rutas dedicadas se mantienen carrito flotante, navegación móvil y widget de chat.

**Advertencia operativa:** una interfaz de checkout NO equivale a una compra real. El botón de confirmar pedido está deshabilitado mientras no exista contrato validado con el administrador Android. Lo mismo aplica a stock, sedes, delivery, pagos, pedidos y TU VERSO WEB. Tampoco se publican descuentos ni sedes ficticias.

## Actualización v1.1.1 — Carta Express

**Solo cambia la ruta `/carta`.** Se elimina el banner editorial alto de esa página, se compacta su cabecera y se muestran buscador, categorías y productos casi de inmediato en móviles y escritorio. Las categorías permanecen accesibles durante el desplazamiento y las tarjetas destacadas se muestran en la grilla móvil sin bloquear la vista de otros productos. **Inicio, Nosotros, Locales, Combos y el resto de páginas no cambiaron de estructura visual.** Se conservaron las interacciones premium de las fichas, los gestos, el carrito y los datos pendientes de integración.

Detalle y verificación: `docs/CARTA_EXPRESS_V1_1_1.md`.

## Entregable y límites

Esta entrega contiene: cabecera y portada editorial con carrusel automático/manual, intro de 1,9 s, historias navegables con progreso de 4,5 s, menú y búsqueda alimentados por un adaptador, fichas con transiciones shared-element/FLIP y personalización, módulo de giro por cuadros si se aporta el video oficial procesado, recomendador de tres preguntas, constructor de combos, carrito con persistencia local y animación de agregado, selector de delivery/recojo con Geolocation API opcional, vista de sedes y widget preparado para el canal **TU VERSO WEB**. Incluye diseño responsive, preferencia de movimiento reducido y fuentes corporativas.

**Esta versión NO se conecta todavía a la administración de la app Android ni recibe pedidos, valida stock, procesa pagos, asigna delivery o crea conversaciones TU VERSO.** El ZIP original no contenía esos contratos/credenciales ni material audiovisual del producto. Se evita simular una operación existente.

En **desarrollo**, se muestran productos/precios de prueba *expresamente etiquetados como datos de diseño*. No son la carta ni ofertas de Pollos B3. En la compilación de producción, la muestra se oculta y no se publica ningún precio sin origen administrativo. `VITE_B3_ENABLE_DESIGN_PREVIEW=true` solo debe usarse en un entorno cerrado de revisión, nunca en una web pública.

## Corrección de arranque (posterior a v1.0.0)

Se quitaron dos imports CSS heredados (`tailwindcss` y `tw-animate-css`) que no estaban declarados como dependencias y provocaban `ENOENT` en `vite build`. La web usa sus estilos propios en `premium.css`. Servidor de desarrollo y previsualización configurados en el puerto **4321**; no se tocaron animaciones ni integraciones.

## Instalar y ejecutar

Requiere Node 20.19+ o 22.12+, y npm.

```bash
npm install
npm run dev
```

Abrir http://localhost:4321. Compilación: `npm run check && npm run build`; servir `dist/` como estático en hosting HTTPS con fallback a `index.html`.

**Nota de validación en esta entrega:** el entorno donde se preparó la modificación no tenía acceso de red a npm. Se verificó la sintaxis TypeScript/JSX y el parseo CSS de forma independiente; no pudo completarse una instalación ni probarse la app React compilada. No declarar la release probada en runtime hasta ejecutar el flujo anterior en un equipo con npm accesible.

Para visualizar la dirección gráfica *sin instalar paquetes*, abrir `client/design-static-preview.html`. Es una **maqueta estática**, no reproduce las interacciones del código React.

## Identidad y recursos

- Imagen oficial conservada sin editar en `client/public/brand/pollos-b3-logo.png`.
- Rojo principal detectado del logo: `#FE1601`.
- Montserrat ExtraBold 800 / Bold 700 para titulares; DM Sans 400/500/600/700 para interfaz.
- No se incluyen fotografías ni videos comerciales de terceros. Antes de publicar, cargar medios aprobados por Pollos B3.
- `scripts/extract-spin-frames.sh` genera los cuadros WebP de un video oficial para `product.spinFrames`.

## Integración con administración y TU VERSO

Consultar `docs/INTEGRACION_ADMINISTRADOR_Y_TUVERSO.md` y `.env.example`. No se debe inventar un endpoint ni integrar un número de WhatsApp como reemplazo del canal WEB.

## Despliegue

`npm run build` produce `dist/`; incluye el `Dockerfile`/`nginx.conf` opcionales para hosting estático con HTTPS terminado en proxy. Antes de producción se deben completar contratos backend y pruebas de pedidos, stock, pagos y accesos por sede.

## URLs limpias en producción

`nginx.conf` contiene la regla SPA `try_files $uri $uri/ /index.html;` para abrir directamente `/carta`, `/carrito`, `/checkout`, etc. Cualquier otro hosting debe configurar el mismo fallback de rutas. Los metadatos de cada página y la indexación avanzada necesitarán revisión SEO cuando se confirme el dominio de Pollos B3; no asumir que una SPA sin prerender ofrece todas las ventajas de SEO multipágina.

## Comprobaciones

```bash
npm run check:static
npm run check
npm run build
npm run dev
```

**Límite de validación:** la actualización v1.1.0 se verificó con análisis estático/sintáctico en el entorno de creación; la compilación integrada, pruebas en dispositivos y conexión con servicios reales requieren ejecución en un entorno con las dependencias de npm instaladas.

## Fotografías de referencia (revisión v1.1.2)

La vista de prueba incluye seis fotografías de Pexels con licencia de uso comercial, etiquetadas como **referenciales**, para evaluar cómo se ve la gastronomía real dentro del diseño premium. Roky's es únicamente referente visual; no se han incorporado imágenes de su sitio. Se preservaron las animaciones. Consulta `docs/FOTOGRAFIAS_REFERENCIALES.md` para fuentes, autores y criterios de sustitución. La carga de imágenes depende temporalmente del CDN de Pexels y debe validarse en un navegador real.

## Carta gastronómica para pollería peruana (v1.1.3)

La ruta `/carta` usa tarjetas con fotografías prioritarias, buscador y categorías sticky, precios expresados en soles, y apertura animada de variantes y cremas. En teléfonos presenta 2 columnas y productos desde el primer pantallazo. No se alteró la portada, Nosotros, Locales ni los demás canales. Todos los nombres y categorías provienen del adaptador del catálogo: no se incluyen nuevos platos ni promociones ficticias. Los ejemplos están marcados como referenciales y no activan órdenes reales.

## Carta inmersiva v1.2.0 (experiencia gastronómica)

La ruta `/carta` presenta una carta vertical, de ancho contenido incluso en escritorio, con fondo oscuro, rojo oficial Pollos B3, plato inicial destacado (solo si hay catálogo), carrusel horizontal de exploración, categorías fijas y selector inferior. Buscador, tamaño de letra y tema son interactivos. Se conserva `ProductDetail` con personalización, animación compartida FLIP y carrito existente. Las demás rutas no se han rediseñado. Las fotografías de demostración siguen etiquetadas como referenciales; no se atribuyen a Pollos B3 ni se permiten pedidos reales sin integrar el backend.

## Piloto exclusivo de Carta (v1.2.1)
La web entra directamente en /carta, con la animación de introducción de 1,9 segundos y un indicador de preparación. Las demás rutas siguen programadas y permanecen ocultas hasta que se establezca VITE_B3_CARTA_PILOT=false. El diseño comercial de las demás páginas no se cambia.

### Continuación de compra dentro de Carta
En el piloto, **Mi pedido, Delivery/Recojo, Datos y Resumen/Pago** aparecen dentro de la misma columna de Carta y comparten el carrito persistente. No se navega a /checkout ni se procesa pago. Los métodos de pago son solo opciones visuales: confirmar está deshabilitado hasta integrar pedidos, precios, cobertura y medios de pago con el administrador de Pollos B3.

## Video giratorio en Carta — demostración (17/11/2026)

Se añadió el componente `VideoGiroDemo` dentro de **/carta** (después del producto principal y antes de las sugerencias) con la grabación enviada por el usuario: pollo a la brasa con papas y ensalada sobre plataforma giratoria. Clip de 4,08 s, optimizado a ~100 KB, sin audio y con poster WebP (~10 KB). El video se reproduce automáticamente solo al entrar en pantalla, se pausa al salir, ofrece control reproducir/pausar y respeta la preferencia de movimiento reducido. El recurso **no es un giro Canvas 360° controlable**, ni debe presentarse como producto oficial B3. Todo el contenido se muestra únicamente cuando la vista de diseño está activa.

**Recursos:** tanto este video anterior como el video nuevo del menú están versionados directamente en GitHub. No se requiere ZIP. La Carta de demostración se muestra en desarrollo y puede habilitarse en una vista cerrada mediante `VITE_B3_ENABLE_DESIGN_PREVIEW=true`; en producción los precios y productos reales deben venir del administrador. No se alteran pagos, pedidos, navegación ni animaciones existentes.

## Splash sincronizado de Carta (v1.2.3)
En modo piloto, la pantalla de carga completa dura **3 segundos**: barra lineal de 0 a 100 % durante **2,75 segundos**, seguida de una salida visual de **0,25 segundos**. El temporizador no se reinicia ante renderizados de React. Se elimina el rótulo duplicado “Pollos B3” bajo el logo de la intro y junto al logo de la cabecera de Carta; los nombres accesibles y el logo oficial se mantienen. En el modo general se preserva la intro de 1,9 segundos. Con preferencia de movimiento reducido se omite la intro, como antes.

## Video visible de Carta (v1.2.4)
Se corrigió la ausencia del video: los recursos binarios **ya están versionados en GitHub**, en `client/public/media/b3-giro-demo.mp4` y `client/public/media/b3-giro-poster.webp`. No es necesario descargar ni descomprimir ningún ZIP. El video se presenta automáticamente en modo piloto (`VITE_B3_CARTA_PILOT=true`), incluso si no se habilitan los productos de diseño (`VITE_B3_ENABLE_DESIGN_PREVIEW=false`). En la parte superior de Carta se añadió el acceso **«VER EL PLATO EN MOVIMIENTO»** que lleva al bloque del video, justo después del producto destacado. El video está identificado como material referencial y no como plato oficial. En el sitio multipágina final, con `VITE_B3_CARTA_PILOT=false`, la demostración se oculta.

## Catálogo de prueba B3 y video — v1.2.5

Sin rediseñar la web, el fixture de la Carta contiene 14 artículos: 6 platos, 5 combos y 3 bebidas, con precios de demostración en soles. Cada artículo tiene asignado un nombre de fotografía suministrada por el usuario. La Carta conserva una tarjeta por fila y el botón de compra; al tocar la fotografía, gira y muestra su contenido (la segunda pulsación la devuelve a su posición). La animación FLIP hacia la ficha de producto y el carrito permanecen.

Los 14 archivos WebP optimizados **ya están publicados en GitHub**, en `client/public/menu/`, junto con el video nuevo de medio pollo y su poster en `client/public/media/`. Un solo `git pull origin main` descarga todos los archivos, sin ZIP. El nuevo video ocupa el bloque audiovisual existente; se conserva el anterior como respaldo. No se modifican las API ni la compra real.

## Carta v1.2.6 — botones y encuadres

Reparado el cambio de sección «Menú / Combos / Bebidas»: el desplazamiento **vertical** mueve únicamente el documento, mientras que la barra de chips se centra mediante su propio desplazamiento **horizontal**. Desde el selector inferior se espera a que se cierre antes de navegar. Se conserva la selección activa durante la animación para que no marque otra categoría temporalmente. Todas las fotografías de `/menu/` se muestran con `object-fit: contain` y escala 94 % para que la presentación quede completa, sin ampliar o recortar el plato.

Las caras posteriores de las fotografías ahora tienen título, descripción breve según el tipo de plato, ingredientes derivados **solo** del nombre proporcionado y precio marcado como referencial en el modo demo. La ficha de compra, tarjeta única por fila, video y animaciones continúan intactos.

## Integración de API móvil de Pollos B3 (v1.3.0)

**Fuente de datos configurada:** `GET https://integrador.integra-b2g.com/api/v1/mobile/config?appId=com.integrab2g.pollosb3` (sin credenciales). Dominio del Integrador facilitado por Pollos B3; configurarlo mediante `VITE_B3_API_BASE_URL` en el `.env` de la raíz. Su disponibilidad debe comprobarse desde la red que usa la aplicación.

**Semántica actual (actualizada v1.3.8):** cuando `ready=true`, el `appId` coincide y tanto `stores` como `products` contienen listas válidas, el Integrador es **autoritativo para sedes y productos publicados**: ambas listas sustituyen la versión anterior, incluso si vienen vacías. La demo de desarrollo (`demo-*`) se conserva separadamente. La caché del navegador se reemplaza por una copia de la respuesta vigente y **nunca alimenta la Carta por sí sola**, evitando platos obsoletos y precios anteriores. Si no se puede consultar la API, se muestra un error, sin fingir una lista oficial vigente.

**Ejemplo suministrado (revisión 8):** `Nogales`, ID `0221b719-195a-45f9-a54a-08e4ef56625c`, `Av. Argentina 1653, Callao 07001`, cobertura 5 km, delivery por km S/ 2.50. Producto nuevo `prueba`, ID `be8383ff-eed2-424f-856d-b5606e9262f2`, categoría `Pollo`, S/ 13.00. Son datos obtenidos de la API; no se crean promociones ni otras sedes.

**Pantalla:** en la Carta piloto local de desarrollo, los 14 productos referenciales permanecen y se añaden únicamente los productos que el Integrador publica en su respuesta vigente. El selector de recojo muestra los locales y direcciones oficiales. No se habilitan pedidos reales ni pagos. Las imágenes relativas `/api/v1/mobile/images/<id>` se resuelven contra la API y usan proxy local de Vite para evitar CORS durante `npm run dev`.

**En desarrollo:** Vite proxy mismo origen `/b3-mobile-config` y `/b3-mobile-images`. **En despliegue estático:** el navegador llama a HTTPS público directamente, y el servidor API debe permitir solicitudes CORS desde el dominio web, o debe configurarse un proxy de mismo origen. No se almacenan claves de administración ni se intenta escribir en el administrador: GET solo modifica el estado visual de la web.

**Verificar:** `npm run check:static`, `npm run check`, `npm run build`. Si falla la API, se muestra un aviso y no se recuperan productos publicados antiguos de la caché; la demo de desarrollo no sustituye un catálogo oficial.

## Microinteracción premium al agregar productos (v1.3.1)

En la ruta **/carta**, al confirmar «Agregar» en la ficha de producto aparece un **sobre B3** de papel cálido que sale del botón, hace un arco corto y cae suavemente en «Ver mi pedido». La primera compra utiliza la posición calculada de la barra, incluso antes de que aparezca. El subtotal animado **cuenta hasta el valor real** sin modificar los precios del carrito ni las operaciones de compra. Al aterrizar el sobre, tres trazos de vapor translúcido se elevan y desaparecen, con una confirmación discreta que se oculta sola. No usa GIF, dependencias nuevas ni sonido.

El efecto se limita a la Carta actual de una sola tarjeta por fila; las demás rutas mantienen el indicador original. La animación imperativa limpia sus nodos al finalizar, cancelarse o desmontarse el componente. Para usuarios que prefieren movimiento reducido, no hay vuelo ni vapor; el importe se actualiza de inmediato. El carrito y el checkout siguen sin aceptar pedidos o pagos reales. Verificar con `npm run check:static`, `npm run check`, `npm run build` y en navegador a 390px y escritorio.

## Túnel Cloudflare para Carta — acceso Vite autorizado (19/11/2026)

El dominio `earthquake-represents-hiv-valentine.trycloudflare.com` está autorizado explícitamente en `vite.config.ts` para `server.allowedHosts` y `preview.allowedHosts`. No se habilita `allowedHosts: true`, dado que Vite advierte del riesgo de exponer código fuente. No se modifica el túnel independiente de la API.

**Importante:** después de `git pull origin main`, hay que **detener el proceso anterior de Vite que ocupa el puerto 4321** y ejecutar `npm run dev` de nuevo. No basta abrir otra ventana: la segunda instancia falla con `Port 4321 is already in use` y seguirá sirviendo la configuración antigua. Conserva abierto `cloudflared tunnel --url http://localhost:4321` para mantener el mismo enlace público.

Si Cloudflare asigna otro nombre de dominio, autorizarlo con `$env:__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="nuevo-dominio.trycloudflare.com"` **en la misma terminal que va a iniciar Vite** antes de ejecutar `npm run dev`.

## Motor de pedidos Android reutilizado para Web — base aislada v1.3.2

Se incorporó la lógica original del branch móvil `feat/b3-premium-animated-toasts-20261123` a `client/public/b3-order-availability-android.js`, con **solo** el almacenamiento de la interacción cambiado a `sessionStorage` (sin persistir nombres, teléfonos y claves del pedido en `localStorage`). Su contrato `FORM` vigente usa **Productos**, **Subtotal** y **Dirección y referencia**, no un resumen TEXT. La web no utiliza `AndroidBridge` real: `web-order-transport.ts` suministra un puente HTTPS de navegador que reenvía exclusivamente los endpoints públicos del Administrador, con idempotencia, `X-Order-Access-Key`, sin cookies administrativas ni credenciales de TU VERSO.

`/b3-mobile-api` se proxifica hacia `/api/v1/mobile` del Administrador **solo con Vite en desarrollo**. Hosting estático definitivo requiere API HTTPS con CORS aprobado o proxy de mismo origen. No publicar este acceso mediante `allowedHosts:true` ni modificar TU VERSO.

**Aún no se activa el envío real desde el checkout**: el piloto de Carta, su diseño, FORM y carrito actual siguen protegidos mientras se verifica el flujo completo de aceptación/rechazo. `VITE_B3_WEB_ORDER_ENABLED=false` por defecto. Los productos de prueba sin UUID publicado nunca podrán formar pedidos reales. 

### Reglas de validación comercial importadas desde Android

`web-order-flow.ts` valida productos UUID publicados y revisión del catálogo. Para Delivery consulta tarifa y sede al Administrador y, si la sede exige agente, crea una interacción idempotente y envía `FORM` exactamente con tres campos. El estado `ACCEPTED` técnico no aprueba la compra: solo los mensajes comerciales OUTBOUND del agente permiten avanzar. Recojo valida la sede sin crear interacción. El pago real sigue bloqueado. La lógica todavía se mantiene separada del JSX, con `VITE_B3_WEB_ORDER_ENABLED=false`.

## Carta B3 — video de vapor en tarjeta de combo (v1.3.3)

Dentro de la categoría **Combos**, la fotografía del producto de demostración `demo-combo-entero-medio` (1 pollo + 1/2 pollo + papas + ensalada + cremas + Pepsi 1.5 L) se sustituye por el video aportado por el usuario, **sin añadir ninguna tarjeta ni sección nueva**. Conserva la misma altura de imagen, el botón «Elegir y agregar» y el giro FLIP al tocar la imagen. El video se reproduce en bucle, silenciado, únicamente mientras está en pantalla y el anverso de la tarjeta es visible; se pausa cuando el usuario gira la tarjeta o cambia de pestaña. Respeta la preferencia de movimiento reducido y utiliza la fotografía original como respaldo cuando el recurso no existe o falla. No aparece en los productos oficiales de la API.

**Instalación del archivo multimedia:** copiar `combo-entero-medio-vapor.mp4` dentro de `client/public/menu/`. El archivo ha sido optimizado sin audio (H.264, 4 s, 174 KB). Si el archivo no se publica todavía, la web conserva la imagen original sin fallos. No es necesario cambiar rutas, precios, carrito o API. La integración se limita a WebPollosB3 y no afecta Android, TU VERSO ni Administrador.

## Carta B3 — video de vapor en primer lugar (v1.3.4)

En la Carta piloto, el combo de demostración `demo-combo-entero-medio` que contiene el video de vapor ahora ocupa **la primera tarjeta destacada**, con el video como **primer elemento visual**, seguido del nombre, descripción y botones originales. Se reproduce automáticamente solo si está visible, siempre **sin audio** y se pausa al girar la fotografía, al salir de la vista o al ocultar la pestaña. En la categoría Combos el mismo producto mantiene su fotografía estática para no duplicar videos; tocar esa foto conserva el giro de la tarjeta. El otro video demostrativo continúa después del destacado. Los productos obtenidos desde la API conservan su orden habitual en ausencia del producto de demostración. No se modifica el carrito, la compra, los precios ni otras rutas.

Requiere conservar `client/public/menu/combo-entero-medio-vapor.mp4` instalado mediante el ZIP de la versión 1.3.3; en caso de no estar disponible, aparece la imagen referencial que ya existía.

## Carta v1.3.5 — tipografía compacta, sin rediseño

Corrección estrictamente tipográfica: el nombre del producto destacado (antes hasta 48 px, Montserrat 800) ahora usa **DM Sans 750, 21 px en escritorio y 19 px en móvil**, del mismo orden que las demás tarjetas. El segundo bloque de video utiliza exactamente la misma escala 21/19 px, sin títulos desproporcionados. La descripción principal pasa a 13 px, con interlineado legible de 1.5, y se conserva el ajuste de accesibilidad del texto ampliado. **No se modifica el orden de los elementos, tamaños de imágenes o video, estructura de una tarjeta por fila, botones, efectos de giro, animaciones, carrito ni checkout.**

## Configuración única de las APIs mediante `.env` — versión 1.3.6

La Carta web utiliza **`VITE_B3_API_BASE_URL`** como URL única para el Administrador móvil. Controla locales, productos, imágenes y las rutas de validación de pedidos (estas últimas siguen sin activarse para clientes reales). Ejemplo:

```ini
VITE_B3_API_BASE_URL=https://integrador.integra-b2g.com
```

**Primera configuración local en Windows, desde la raíz `WebPollosB3`:** `if (!(Test-Path .env)) { Copy-Item .env.example .env }` y `notepad .env`. El archivo real `.env` queda excluido de Git por seguridad y se conserva entre `git pull`; **solo la plantilla `.env.example` se publica**. No copiar tokens de administrador o de TU VERSO a variables `VITE_*`, porque el navegador puede leerlas.

Al cambiar el túnel, editar únicamente esa línea a la nueva URL HTTPS **sin ruta** (`https://nuevo-host.trycloudflare.com`) y **reiniciar Vite**: `Ctrl+C`, `npm run dev`. El proxy de Vite (configuración, imágenes, pedidos) y el cliente se dirigirán al nuevo origen. Para `npm run build`, el valor se incorpora en la compilación y requiere volver a compilar. Para la API en hosting público se necesita HTTPS y CORS del Administrador o un proxy propio. `VITE_B3_MOBILE_CONFIG_URL` sigue leyéndose como compatibilidad para despliegues anteriores, pero no se necesita en la plantilla nueva.

La variable opcional `VITE_B3_PUBLIC_CATALOG_URL` queda independiente porque representa **otro contrato de catálogo** con una ruta no confirmada; no se inventa su endpoint. No se modifican Android, TU VERSO, Administrador ni el diseño web.

## Integrador con dominio permanente — WebPollosB3 v1.3.7

El origen predeterminado del proxy Vite, el cliente web y la plantilla `.env.example` se actualizan a `https://integrador.integra-b2g.com`, según el dominio comunicado por Pollos B3. El archivo `.env` real está ignorado por Git y **no se modifica automáticamente**: al actualizar el repositorio cambiar manualmente `VITE_B3_API_BASE_URL` y reiniciar Vite. No se añade una imagen a un producto sin fotografía; la ficha conserva el indicador «IMAGEN POR PUBLICAR» si la API no publica una URL de imagen o si falla su carga. No se realizan cambios en el Integrador, Android, TU VERSO ni el diseño de la Carta.

## v1.3.8 — retirar productos antiguos de la Carta

Incidencia comprobada: la configuración oficial de Pollos B3 revisión **17** devuelve siete productos publicados y **no incluye «prueba»**. La Carta mezclaba la revisión anterior con la caché `b3-mobile-products-v1:com.integrab2g.pollosb3` mediante una unión aditiva. Se corrigió `usePublicStore` para no mostrar productos de un `localStorage` viejo, `applyMobileConfig` para sustituir los productos publicados y `cacheMobileProducts` para guardar únicamente la fotografía de la última respuesta oficial. Tras sincronizarse una revisión válida, los artículos que ya no existen se retiran también del carrito local (no se borra el historial ni se cambia un pedido ya confirmado). Si la API no devuelve `products` como lista, la sincronización se rechaza y **no elimina productos por una respuesta parcial**.

Las 14 tarjetas `demo-*` siguen siendo material referencial únicamente durante el desarrollo o la vista previa autorizada; no se envían como pedidos reales. Los siete productos de la revisión 17 mantienen su `image_url` publicada, resuelta vía el proxy HTTPS existente. Sin cambios visuales, de Android, TU VERSO o del Administrador.

## Desarrollo QA — checkout invitado web sin alterar la Carta (v1.4.0-web-checkout-qa)

Se implementó una rama exclusiva `feat/pollos-b3-web-checkout-guest-20261130` para adaptar los contratos de `josmiguelv/Aplicacion-Mobil`, rama `release/pollos-b3-playstore-v1`, **solo lectura**. La interfaz existente conserva los cuatro pasos `cart → delivery → contact → payment` y las clases del diseño. Compra como invitado con nombres, apellidos, celular internacional, correo y notas opcionales; no inventar login Google hasta integrar Firebase Auth Web y su validación real. 

Motor `client/src/lib/storefront/web-guest-order.ts`: catálogo oficial obligatorio, solo UUID, precios exactos, localidad y medios publicados, cotización por `POST /api/v1/mobile/fulfillment/resolve`, disponibilidad GET (si `consultOrderAvailability=true`), CREATE con clave idempotente, FORM 1, espera de mensaje comercial `aceptar` (no estado técnico), FORM 2 con claves independientes, Yape/Plin con carga binaria y URL firmada y efectivo sin cobro en línea, segunda aprobación con baseline anterior y confirmación solo por mensaje del asesor. Los pedidos confirmados se conservan solo en `sessionStorage` de la pestaña y se libera la canasta. **No hay historial multi-dispositivo ni pago de tarjeta.**

**Limitación real:** el Integrador exige coordenadas `latitude/longitude` para delivery. En web se ofrece ubicación del propio destino mediante permiso del navegador o entrada explícita de coordenadas de un pin; no usar GPS del cliente para entregar a otra persona sin verificar. No se inventan cotizaciones ni direcciones. Las opciones publicadas provienen de /config y /fulfillment/resolve.

**Seguridad de despliegue:** `VITE_B3_WEB_ORDER_ENABLED=false` por defecto; habilitar exclusivamente con autorización para enviar solicitudes reales en un entorno controlado. Vite tiene proxy local `/b3-mobile-api`; producción requiere HTTPS/CORS o reverse proxy autorizado para el dominio web y confirmación de que el backend admite tráfico de navegador además del cliente móvil. Enviar FORM real puede asignar agentes de TU VERSO; no activar durante desarrollo indiscriminadamente. No hay cambios en Android, Integrador, Administrador ni TU VERSO. Las operaciones de POST no se ejecutan por abrir la Carta: exigen acción del comprador.

**Pendiente de certificación E2E:** pago Yape/Plin, permisos de ubicación, error de red/recuperación de solicitudes inciertas, segundo FORM, respuesta tardía, cierres, cancelaciones y estados de seguimiento por sesión. No vender como totalmente funcional hasta pasar las pruebas autorizadas.

### Recuperación segura (QA)

Una creación POST con ACK perdido puede recuperarse únicamente desde la misma pestaña y con **el mismo Idempotency-Key y el mismo cuerpo**. Tras establecer interactionId, los FORM y la carga de comprobante pueden quedar en estado incierto ante fallos de red; no se reenvían automáticamente. El endpoint de subida de comprobantes no ofrece idempotencia en su contrato actual. En caso de resultado incierto, la web ofrece cancelación controlada o soporte, **nunca un segundo cargo ni una confirmación inventada**. Los pedidos confirmados pueden verse en el checkout como historial local de esta pestaña, pero todavía no existe seguimiento autenticado persistente entre dispositivos.

### Contadores oficiales en QA

La web lee `orderAcceptance.enabled/minutes` y `paymentTimeEnabled/paymentWaitMinutes` desde `/config` cuando están publicados y genera contadores locales **solo después del ACK del FORM correspondiente**. Nunca inventa una aprobación/rechazo por llegar a 00:00: sigue consultando estado autenticado y exige que el Integrador confirme la decisión. Si la sede desactiva la aceptación manual (`orderAcceptance.enabled=false`), la compra web se bloquea hasta certificar formalmente ese recorrido; el modo Android no se copia sin verificar.

## QA de checkout web basado en Android release

Consultar [docs/WEB_CHECKOUT_QA.md](docs/WEB_CHECKOUT_QA.md) para contratos revisados, pasos del checkout como invitado, pruebas ejecutadas y bloqueos reales de activación. Rama `feat/pollos-b3-web-checkout-guest-20261130`; `VITE_B3_WEB_ORDER_ENABLED=false` de manera predeterminada. No se fusionó ni se desplegó en producción.
