import fs from 'node:fs';
import assert from 'node:assert/strict';

const router=fs.readFileSync('client/src/lib/navigation.tsx','utf8');
const home=fs.readFileSync('client/src/pages/Home.tsx','utf8');
const checkout=fs.readFileSync('client/src/pages/CartaCompra.tsx','utf8');
const orders=fs.readFileSync('client/src/pages/WebOrdersLive.tsx','utf8');

assert.ok(router.includes("cleaned === '/pedidos' ? '/pedidos' : '/carta'"),
  'En modo Carta, la ruta Mis pedidos no puede regresar a /carta');
assert.ok(router.includes("path !== '/pedidos'"),
  'La navegación SPA no debe transformar /pedidos en /carta');
assert.ok(!checkout.includes('to="/pedidos"')&&checkout.includes('onClick={onTracking||onClose}'),
  'El botón confirmado debe abrir el popup sin salir de Carta');
assert.ok(!checkout.includes('href="/pedidos"'),
  'La navegación con enlace tradicional recarga el splash');
assert.ok(home.includes("route!=='/pedidos'"),
  'El splash nunca debe mostrarse sobre la ruta de pedidos');
assert.ok(home.includes("!/^\\/pedidos\\/?$/.test(window.location.pathname)"),
  'Un enlace directo al historial tampoco debe disparar el splash');
assert.ok(home.includes("route==='/pedidos'&&<OrdersPage"),
  'La ruta Mis pedidos debe mostrar el componente de historial');
assert.ok(orders.includes('readWebSession()')&&orders.includes('readWebOrderHistory()'),
  'Conservar pedidos confirmados durante la misma sesión');
console.log('PASS: navegar de Pedido confirmado a Mis pedidos sin redirigir ni reiniciar splash.');

const carta=fs.readFileSync('client/src/pages/CartaInmersiva.tsx','utf8');
const popup=fs.readFileSync('client/src/pages/OrdersTrackingPopup.tsx','utf8');
assert.ok(carta.includes('ClipboardList')&&carta.includes('<OrdersTrackingPopup')&&!carta.includes('Tamaño de letra'),'Sustituir T por seguimiento sin navegación');
assert.ok(carta.includes('Buscar plato')&&carta.includes('openPurchase'),'Conservar buscador y carrito');
assert.ok(popup.includes('showModal()')&&popup.includes('trackingOverlay')&&popup.includes('<WebOrdersLive'),'Popup accesible y flujo existente de pago y chat');
const global=fs.readFileSync('client/src/pages/GlobalOrderTracking.tsx','utf8');
const app=fs.readFileSync('client/src/App.tsx','utf8');
assert.ok(app.includes('<GlobalOrderTracking />')&&global.includes('15000')&&global.includes('stopped||busy')&&global.includes('some(s=>isTrackableWebOrder(s)')&&global.includes('window.clearTimeout(timer)')&&global.includes('checkoutPollingKeys.has(s.createKey)')&&orders.includes('refreshing.current')&&!orders.includes('setInterval(()=>{if(document.visibilityState'),'Seguimiento automático global acotado y sin duplicar temporizadores');
assert.ok(checkout.includes('if(!trackingOverlay)window.scrollTo')&&checkout.includes('initialChat'),'Mantener posición de carta y abrir chat existente');
assert.ok(orders.includes('Último estado guardado')&&orders.includes('deadlineFor(s)'),'No inventar estados o plazos del historial');
assert.ok(orders.includes('listWebOrders().filter(isTrackableOrder)')&&orders.includes('onResume(s.createKey,true)'),'Seguimiento y chat individual de múltiples pedidos');
assert.ok(popup.includes('orderKey={selected}')&&checkout.includes('readWebOrder(session.createKey)'),'Nunca sustituir la nueva compra al consultar un pedido anterior');

const purchaseCss=fs.readFileSync('client/src/pages/carta-compra.css','utf8');
const trackingStyle=purchaseCss.match(/\.b3-website--menu \.b3-ci-focus-orders\{([^}]+)\}/)?.[1]||'';
assert.ok(trackingStyle.includes('background:#143b2c;color:#e6fff0')&&trackingStyle.includes('appearance:none'),'El botón de seguimiento debe tener fondo y texto de alto contraste explícitos');

const entry=fs.readFileSync('client/src/main.tsx','utf8');
assert.ok(entry.includes("!['/carta','/pedidos'].includes(window.location.pathname.replace("),'El arranque conserva acceso directo a pedidos incluso con barra final');
