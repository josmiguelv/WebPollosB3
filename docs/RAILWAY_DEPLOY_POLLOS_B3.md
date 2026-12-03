> **Actualización 03/12/2026:** consultar [operación vigente](OPERACION_VIGENTE_20261203.md) para arquitectura, contratos actuales, QA y producción. El contenido siguiente conserva antecedentes históricos; las afirmaciones de integración pendiente, publicación inicial y ramas antiguas no describen necesariamente el estado actual. No usar instrucciones históricas para cambiar flags o contratos productivos.

# Pollos B3 · Despliegue de la Web/PWA en Railway

**Alcance:** solo repositorio `josmiguelv/WebPollosB3`. No modificar Android, TU VERSO ni Administrador/Integrador.

**Estado:** preparado para Railway; no equivale a haber desplegado a producción.
La publicación inicial debe ser **solo lectura de catálogo**, con pedidos reales
deshabilitados hasta certificar pruebas comerciales E2E con un agente.

## 1. Contenedor incluido

- `Dockerfile` en la raíz: Node 22/Vite -> `dist/` -> Nginx.
- `nginx.conf`: escucha en **puerto 8080**; SPA fallback para `/carta`
  y otras rutas; sirve `manifest.webmanifest`, iconos, splash Android y `sw.js`.
- `GET /healthz`: 200 `ok`; no depende del Integrador.
- Proxy HTTPS de mismo origen:
  - `/b3-mobile-config` -> `/api/v1/mobile/config`.
  - `/b3-mobile-api/*` -> `/api/v1/mobile/*`.
  - `/b3-mobile-images/*` -> `/api/v1/mobile/images/*`.
- El proxy no reenvía `Authorization` ni `Cookie` administrativos, pero preserva
  los encabezados específicos del pedido hacia los endpoints públicos.
- `sw.js` y el manifiesto no se cachean a largo plazo; el tráfico de API/pagos
  nunca se almacena offline.

## 2. Crear servicio independiente en Railway

1. En Railway crear un proyecto nuevo, sugerencia **Pollos-B3-Web**.
   No reutilizar ni reemplazar los servicios del Integrador o TU VERSO.
2. Añadir un servicio **GitHub Repo** y seleccionar
   `josmiguelv/WebPollosB3`.
3. Rama de validación: `feat/b3-web-checkout-validation-20261130` en QA.
   En producción conectar solo la rama aprobada después de terminar QA y
   fusionar la revisión. Evitar despliegues automáticos de la rama experimental
   sobre el dominio público.
4. **Root Directory**: raíz del repositorio (`/`). No seleccionar `client/`.
5. **Builder**: Dockerfile; `Dockerfile` se detecta en la raíz automáticamente.
   **Start Command**: dejar vacío para usar `nginx -g 'daemon off;'`.
6. En **Variables** del servicio establecer:

```dotenv
PORT=8080
VITE_B3_API_BASE_URL=https://integrador.integra-b2g.com
VITE_B3_USE_SAME_ORIGIN_PROXY=true
VITE_B3_CARTA_PILOT=true
VITE_B3_ENABLE_DESIGN_PREVIEW=false
VITE_B3_QA_COMMERCE=false
VITE_B3_WEB_ORDER_ENABLED=false
```

**Importante:** las variables `VITE_*` se compilan en el bundle de React.
El Dockerfile declara sus `ARG` y valores seguros por defecto.
Para cambiar el checkout público se necesita **nueva compilación y despliegue**.
No poner tokens, contraseñas ni credenciales en `VITE_*`.
El modo QA local (`npm run qa:enable`) no debe activarse en Railway.

7. En **Settings > Deploy**:
   - Puerto de servicio `8080` (coincide con `PORT`).
   - Healthcheck Path: `/healthz`.
   - Healthcheck Timeout: puede dejarse en el valor predeterminado.
   - Reinicios según el valor predeterminado del servicio.
8. Generar primero el dominio HTTPS `*.up.railway.app` y comprobar el servicio.
   Los cambios de API del Integrador o TU VERSO no forman parte de esta publicación.

Para proyectos nuevos se configuran estos valores en el panel;
`railway.json`/`railway.toml` (Config as Code) ya no son el sistema
recomendado para servicios nuevos según la documentación oficial actual.

## 3. Comprobaciones después del primer deploy

Desde PowerShell, sustituir el valor por el dominio realmente emitido por Railway:

```powershell
$web = "https://TU-DOMINIO-REAL.up.railway.app"
Invoke-WebRequest "$web/healthz"
Invoke-WebRequest "$web/manifest.webmanifest"
Invoke-WebRequest "$web/sw.js"
Invoke-WebRequest "$web/carta"
Invoke-WebRequest "$web/pedidos"
Invoke-RestMethod "$web/b3-mobile-config?appId=com.integrab2g.pollosb3"
```

Resultados esperados:
- Healthcheck 200 `ok`.
- `/carta` y `/pedidos` sirven la SPA.
- Splash, iconos y fotos visibles, PWA instalable con HTTPS.
- Configuración del catálogo obtenida del Integrador (sin catálogo demo).
- **No** debe existir ningún botón capaz de crear pedidos reales en esta
  primera publicación (`VITE_B3_WEB_ORDER_ENABLED=false`).
- Revisar en móvil Android/iPhone pantalla táctil, márgenes safe-area,
  barra de carrito y apertura de checkout.

## 4. Dominio `pollosb3.com`

Una vez validado el dominio temporal:

1. Añadir `pollosb3.com` y `www.pollosb3.com` en Railway > Networking > Custom Domain.
2. En Namecheap DNS configurar **exactamente los registros que Railway indique**.
   No inventar valores A/CNAME/TXT.
3. Esperar verificación DNS y HTTPS; probar ambos nombres y definir cuál será el canónico.
4. Comprobar que el certificado SSL y la instalación PWA funcionen en un celular real.

## 5. Gate de compras reales

**NO activar automáticamente** `VITE_B3_WEB_ORDER_ENABLED=true`.
Primero certificar con agente disponible de la sede autorizada:
cotización, CREATE idempotente, primer FORM, aceptación/rechazo,
vencimientos, segundo FORM de pago, Yape/Plin y comprobante,
efectivo, chat, cancelaciones y cierre. Verificar estados en Integrador/TU VERSO
**solo en lectura desde este proyecto**, sin alterar la producción de los otros
servicios. Separar QA y producción.

## 6. Pruebas del contenedor

GitHub Actions ejecuta:
- `npm run check:static`, `npm run check` y `npm run build`.
- Construcción real de Docker en Linux con pedidos desactivados.
- Nginx levantado en el puerto 8080; prueba `/healthz`, `/carta`,
  `/pedidos`, `manifest.webmanifest` y `sw.js`.
- Suite visual de PWA para 320, 360, 390, 430 y 768 píxeles.

Para reproducir localmente con Docker instalado:

```powershell
docker build -t pollos-b3-web:railway .
docker run --rm -p 8080:8080 pollos-b3-web:railway
```

En otra ventana:
```powershell
Invoke-WebRequest http://localhost:8080/healthz
Start-Process http://localhost:8080/carta
```

No introducir recursos `/privacidad` o `/eliminar-cuenta` ficticios:
si se requieren para Google Play, deben existir páginas legales reales con su
contenido aprobado, no solo rutas que redirijan a la Carta.
