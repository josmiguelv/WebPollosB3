# Mapa de componentes

Rutas bajo client/src. Responsabilidades orientativas; consultar imports y llamadas antes de editar.

| Archivo | Responsabilidad |
|---|---|
| main.tsx / App.tsx | arranque, piloto, registro PWA, seguimiento global |
| pages/Home.tsx | catálogo, navegación, carrito y experiencia general |
| pages/CartaInmersiva.tsx | carta, búsqueda, categorías, medios, recomendados |
| pages/RecommendedComboModal.tsx | detalle de combo |
| pages/CartaCompra.tsx | checkout, formularios, pagos, chat, estado visual |
| pages/WebOrdersLive.tsx / OrdersTrackingPopup.tsx | historial y seguimiento |
| pages/GlobalOrderTracking.tsx | polling visible, propiedad de consultas, avisos |
| pages/B3DeliveredSurvey.tsx | encuesta tras entrega |
| pages/B3BusinessInfo.tsx / B3CustomerActions.tsx | presentación, compartir e instalación |
| pages/B3StateIllustration.tsx / PaymentArtwork.tsx | arte de estados y pagos |
| pages/chat-image-cache.ts | blobs IndexedDB |
| lib/storefront/api-base.ts / mobile-config.ts / mobile-config-adapter.ts / catalog.ts | origen, configuración y adaptación de catálogo |
| lib/storefront/store-reception.ts / delivery-geocoding.ts | elegibilidad, horarios y geocodificación |
| lib/storefront/web-checkout-validation.ts / web-order-flow.ts | cotización y validación comercial |
| lib/storefront/web-commerce-client.ts | sesiones, transporte, estados, recuperación, chat, cierre |
| lib/storefront/web-reservations-client.ts / scheduled-order-forms.ts | cotización programada, FORM y legados |
| lib/storefront/cart-settlement.ts / payment-ui.ts | liquidación del carrito y presentación de pago |
| lib/storefront/web-qa-config.ts | gate comercial |
| lib/pwa/register-pwa.ts / public/sw.js | registro y caché PWA (public bajo client) |

CSS específico junto a páginas; conservar estilos alternativos porque piloto puede desactivarse. No eliminar componentes por nombre sin comprobar referencias. Dockerfile, nginx.conf y vite.config.ts en raíz controlan compilación y proxy. scripts/check-*.mjs y package.json definen regresión estática. Ver CONTRATOS_API y MAQUINA_ESTADOS.
