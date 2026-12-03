# Pollos B3 Web/PWA — operación vigente, 03/12/2026

## Estado y alcance
Versión package.json 1.3.8. Producción main b42772616c7405ff5d136e2a609fac452e91598c, Railway SUCCESS (561ef056-091a-4aa4-a4e5-a0b874a91134). QA aprobado visualmente b8ac081e9504f1179506d1a44ac75217a0021f33. Este registro acredita despliegue, no certificación exhaustiva E2E. Solo WebPollosB3; Android, Integrador y TU VERSO son dependencias externas de solo lectura para mantenimiento. No modificar DNS, variables o servicios externos sin autorización.

## Arquitectura
React 19, TypeScript 5.9, Vite 7, Framer Motion 12, Lucide; Node 22 Alpine compila, Nginx 1.27 sirve SPA en 8080. /healthz verifica contenedor, no salud comercial. El navegador consulta Integrador (integrador.integra-b2g.com), que comunica con TU VERSO. No se exponen credenciales administrativas. Proxy mismo origen /b3-mobile-config, /b3-mobile-api y /b3-mobile-images. AppId com.integrab2g.pollosb3. Catálogo, precios, disponibilidad, medios, horarios y modalidades provienen de configuración publicada; el carrito no es autoridad de precio.

## Carta y marca
CartaInmersiva.tsx conserva cabecera, búsqueda, seguimiento, carrito, categorías, recomendados, FLIP y medios oficiales. Orden ascendente por precio mínimo dentro de categorías; recomendados conservan su selección. Video cuando está habilitado, fallback a imagen. B3BusinessInfo.tsx y b3-business-info.css implementan el cuarto botón, diálogo nativo, lema aprobado «La pollería más viral de Santa Anita», identidad y valores comerciales propuestos, locales/horarios desplegables desde catálogo, enlaces sociales solo si configurados, instalación y compartir. No se afirma historia fundacional ni teléfonos sin confirmar. Cerrar no reinicia carta. Catálogo nulo se maneja con lista vacía. Sin QR/NFC de navegación; QR de pago oficial es distinto.

## Compra
CartaCompra.tsx coordina interfaz; web-commerce-client.ts implementa transporte; scheduled-order-forms.ts construye formularios programados; web-reservations-client.ts conserva cotización y compatibilidad de reservas legadas. Modalidades: delivery/recojo ahora o programado. GPS voluntario y cobertura/cotización por Integrador antes de datos personales; Geoapify opcional para dirección, no autoridad de tarifa ni distancia vial. Referencia y observaciones opcionales se incorporan al FORM cuando existen. Validar sede, horario, agente, catálogo y método publicado. Invitado; no prometer cuenta autenticada ni historial multidispositivo.

Flujo nuevo inmediato y programado: cotizar (programado usa reservations/quote), crear interacción idempotente, primer FORM, decisión comercial del agente, ventana de pago, segundo FORM, decisión comercial, seguimiento, entrega, cierre y encuesta. kind=immediate identifica transporte, no necesariamente modalidad; fecha/hora distinguen programado. No usar API de reserva transaccional legada para nuevos pagos. No prometer bloqueo de inventario ni persistencia en mobile_scheduled_orders. Efectivo declarado no equivale a cobrado; Yape/Plin con QR publicado y comprobante autorizado, no marcar pagado por subida. Tarjeta no certificada. Respetar plazos del servidor; no reenviar FORM incierto sin reconciliación. Cancelación/rechazo/vencimiento requieren cierre conforme al contrato. Tiempos de preparación por modalidad y sede; no son tiempo de traslado ni cuenta regresiva.

## Chat y seguimiento
Chat habilitado tras aceptación; comandos comerciales se presentan en lenguaje natural. Composer con cámara/fotos, vista previa y envío; chat abre al final. chat-image-cache.ts usa IndexedDB b3-chat-media para recuperar imágenes enviadas localmente, no Cache Storage. Revisar retención y eliminación antes de ampliar uso; no almacenar comprobantes en ese caché. GlobalOrderTracking.tsx consulta cada 15 s solo con página visible y pedidos rastreables con identificador; checkout mantiene su propia consulta y usa checkoutPollingKeys + evento de cambio de propietario para evitar duplicación. Mis pedidos conserva actualización manual. Avisos visuales por transición; no garantiza sonido ni notificación con navegador cerrado. Estados: aceptado, confirmado, preparación, despacho/listo para recoger, entregado y terminales. Cierre al recibir señal real de entrega. B3DeliveredSurvey.tsx presenta encuesta independiente y acción de instalar; no inventar entrega ni valoración. Reservas legadas confirmadas tienen límites de seguimiento.

## PWA y privacidad
manifest.webmanifest name y short_name Pollos B3, id/start_url /carta, scope /, standalone, iconos 192/512. Chrome muestra origen del sitio, no nombre de APK; no se puede ocultar desde la web. iOS usa Safari > Compartir > Añadir a pantalla de inicio. sw.js solo Cache Storage de shell y arte público; API, comprobantes, pedidos, auth y recursos firmados excluidos. El almacenamiento local de sesión y el IndexedDB de chat son mecanismos distintos; no afirmar que no existe almacenamiento local de datos privados. No incluir claves de acceso, PII ni recibos en logs o analítica. VITE_* son públicas y de compilación; nunca secretos. Geoapify requiere restricciones de origen/cuota. Web Push no implementado.

## Operación y publicación
QA: qa/b3-cleanup-progressive-20261202, https://pollos-b3-web-qa-production.up.railway.app/carta. Producción: main, https://www.pollosb3.com/carta. Servicios independientes en proyecto Pollos-B3-Web. Docker ejecuta npm run check:static && npm run check && npm run build. Variables seguras por defecto no equivalen a valores efectivos de Railway; no cambiar flags para documentar. QA puede usar backend real: coordinar agente y evitar pagos reales. Verificar SHA de QA y SUCCESS, pruebas visuales y comerciales autorizadas, PR a main con SHA esperado, SUCCESS producción y smoke test /healthz, /carta, manifest, sw.js. Si falla, detener cambios; conservar despliegue previo y usar rollback autorizado. No mezclar cambios de otros proyectos.

## Matriz de regresión
- 320/360/390/430/768 px, cabecera cuatro botones, modal, Escape/cerrar, carrito y scroll.
- Catálogo vacío/error, imágenes y video oficial, categorías y precios, recomendados y variantes.
- GPS permitido/denegado, dirección/referencia, sede cerrada, agente no disponible, cuatro modalidades.
- Primer y segundo FORM, observaciones, aceptación/rechazo, efectivo exacto/vuelto, Yape/Plin, comprobante inválido, timeout, cancelación, recuperación sin duplicar.
- Chat texto/imagen, recarga, cambio de foco, varios pedidos, preparación/despacho/entrega, cierre y encuesta.
- PWA instalación Android/iOS, actualización de assets, offline sin pedidos, sin caché de API.
- Registrar fecha, SHA, entorno, resultado, evidencia y limitaciones. SUCCESS de Docker no sustituye pruebas de navegador ni agente.

## Auditoría y pendientes
No hay medición de Lighthouse, tráfico o memoria en esta revisión. Priorizar medición antes de cambios de caché, multimedia, dependencias o polling. Revisar concurrencia de refresco manual/global, retención de IndexedDB, actualización de branding no versionado en SW y crecimiento de caché. Docker no declara actualmente ARG de redes sociales aunque el frontend lee VITE_B3_INSTAGRAM_URL/TIKTOK_URL/FACEBOOK_URL; corregir en QA sin inventar enlaces. No cambiar contrato ni eliminar recursos sin pruebas. Documentos anteriores son históricos cuando contradicen este estado.

## Optimización QA 03/12
31f1242 y 5cf71d5: reloj de historial condicionado a plazos, sincronización de historial, lectura única por ciclo y eliminación de claves obsoletas. Ambos SUCCESS en Railway QA. Cambio siguiente: exclusión mutua por createKey entre refresco manual y global, liberada en finally; se omite consulta si checkout posee la clave. No cancela solicitudes ya iniciadas al abrir checkout; esa carrera requiere prueba adicional. Sin medición de ahorro ni certificación E2E.

### PWA y multimedia
0f2057b y 4f79b56 SUCCESS QA. SW omite Range, Authorization y assets con query; assets compilados cache-first, branding/menu red primero con fallback, errores de escritura no bloquean entrega. No se fuerza activación del worker. Carta ya utiliza IntersectionObserver, preload none, lazy y decoding async. No modificar reproducción ni arte sin medición. Chat: lectura agrupada en una transacción IndexedDB por apertura/revisión, URLs revocadas al desmontar; sin borrar imágenes ni alterar formato persistido. Retención pendiente de contrato remoto. Dependencias declaradas: cuatro runtime (React, React DOM, Framer Motion, Lucide), seis dev; no eliminar ni actualizar versiones sin auditoría de imports, lockfile y pruebas. No hay métricas de ahorro verificadas.

## Cierre de auditoría de código (QA)
1b8bcb1 SUCCESS en Railway, deployment 23a2e287-3ea5-4bff-b920-93bec0a52d7a. Cinco optimizaciones compiladas. Árbol Git revisado: no existe package-lock.json; Docker Node 22 ejecuta npm install, no npm ci. Riesgo: resolución variable de dependencias transitivas. React, React DOM, Framer Motion y Lucide tienen uso directo en UI. No cambiar versiones ni retirar paquetes sin lockfile generado por npm y pruebas. Próximo paso reproducible en checkout QA: npm install --package-lock-only; npm ci; npm audit; npm run check:static; npm run check; npm run build; revisar diff y adaptar Docker/CI a npm ci en un commit separado. No generar lockfile manualmente.
Validación pendiente en navegador: compra inmediata delivery/recojo, reserva, aprobación/rechazo, pago y comprobante, chat bidireccional con imágenes tras recarga, entrega/encuesta, PWA offline/online y actualización, reproducción visible de videos. No realizar pedidos reales sin coordinación. Medir transferencia, memoria, LCP y solicitudes antes/después; no afirmar porcentajes sin medición. Producción sin cambios.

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
Etapas 1–8 ejecutadas en QA con conservación de rutas alternativas y recursos oficiales. Pendiente etapa 9: prueba Chromium, PWA, historial y flujos de compra autorizados. No declarar certificación integral ni publicar producción hasta aprobar estas pruebas.
