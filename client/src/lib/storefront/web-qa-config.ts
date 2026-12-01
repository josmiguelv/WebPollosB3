/**
 * En pruebas locales se habilitan pedidos reales solo mediante una opción QA
 * explícita. Nunca se interpreta DEV por sí solo como autorización de compra.
 * El build público mantiene el control independiente VITE_B3_WEB_ORDER_ENABLED.
 */
export function isWebOrderingEnabled():boolean {
  return import.meta.env.VITE_B3_WEB_ORDER_ENABLED === 'true' ||
    (import.meta.env.DEV && import.meta.env.VITE_B3_QA_COMMERCE === 'true');
}

export function showDemoCatalog():boolean {
  if (import.meta.env.DEV && import.meta.env.VITE_B3_QA_COMMERCE === 'true') return false;
  return import.meta.env.DEV ||
    import.meta.env.VITE_B3_ENABLE_DESIGN_PREVIEW === 'true';
}
