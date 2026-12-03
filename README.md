# Pollos B3 Web/PWA

Carta y pedidos oficiales de Pollos B3, Santa Anita, Lima. Versión 1.3.8. Producción: https://www.pollosb3.com/carta. QA: https://pollos-b3-web-qa-production.up.railway.app/carta.

## Documentación vigente
- [Arquitectura y operación](docs/OPERACION_VIGENTE_20261203.md)
- [Integración y contratos comerciales](docs/INTEGRACION_ADMINISTRADOR_Y_TUVERSO.md)
- [PWA y recursos](docs/PWA_MOBILE_POLLOS_B3.md)
- [Railway y publicación](docs/RAILWAY_DEPLOY_POLLOS_B3.md)
- [QA y regresión](docs/QA_PEDIDOS_WEB_B3.md)
- [Registro de publicación y recuperación](docs/RELEASE.md)

## Manuales técnicos
- [Reglas para agentes](AGENTS.md)
- [Contratos API](docs/CONTRATOS_API.md)
- [Máquina de estados](docs/MAQUINA_ESTADOS.md)
- [Seguridad y privacidad](docs/SEGURIDAD_Y_PRIVACIDAD.md)
- [Diagnóstico](docs/TROUBLESHOOTING.md)
- [Mapa de componentes](docs/MAPA_COMPONENTES.md)

## Desarrollo local
Node 22, npm. Desde raíz: `npm install`, `npm run check:static`, `npm run check`, `npm run build`, `npm run dev`. Vite: http://localhost:4321/carta. Consultar .env.example y Dockerfile para configuración; no copiar valores de producción ni secretos. Pedidos locales deshabilitados por defecto; pruebas comerciales requieren autorización y agente coordinado.

## Alcance
Solo WebPollosB3. Android, Integrador, Administrador y TU VERSO se consultan en lectura. Cambios funcionales en QA primero, producción previa autorización y SUCCESS de Railway. No inventar datos comerciales. El historial de versiones anteriores permanece en Git.
