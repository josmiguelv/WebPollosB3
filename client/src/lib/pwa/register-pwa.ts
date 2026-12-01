/** PWA opt-in for installed browser experience, never for vite development.
 * Orders/payment depend on live Integrador: service worker must not cache API.
 */
export function registerB3Pwa():void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load',()=>{
    void navigator.serviceWorker.register('/sw.js',{scope:'/'})
      .catch(error=>console.warn('[B3 PWA] Instalación offline no disponible',error));
  },{once:true});
}
