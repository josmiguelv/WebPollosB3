import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { registerB3Pwa } from './lib/pwa/register-pwa';
// Durante el piloto conservar el acceso directo al historial de pedidos.
if (import.meta.env.VITE_B3_CARTA_PILOT !== 'false' && !['/carta','/pedidos'].includes(window.location.pathname.replace(/\/+$/, ''))) {
  window.history.replaceState({}, '', '/carta' + window.location.search + window.location.hash);
}
const root = document.getElementById('root');
if (!root) throw new Error('No se encontró la raíz de la aplicación Pollos B3.');
createRoot(root).render(<App/>);

registerB3Pwa();
