# Pollos B3 Web · Railway production container.
# Vite variables are COMPILE-TIME values, not runtime environment switches.
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm install --no-audit --no-fund
COPY . .

ARG VITE_B3_API_BASE_URL=https://integrador.integra-b2g.com
ARG VITE_B3_CARTA_PILOT=true
ARG VITE_B3_WEB_ORDER_ENABLED=false
ARG VITE_B3_USE_SAME_ORIGIN_PROXY=true
ARG VITE_B3_QA_COMMERCE=false
ARG VITE_B3_GEOAPIFY_KEY
ARG VITE_B3_INSTAGRAM_URL
ARG VITE_B3_TIKTOK_URL
ARG VITE_B3_FACEBOOK_URL
ENV VITE_B3_API_BASE_URL=${VITE_B3_API_BASE_URL} \
    VITE_B3_CARTA_PILOT=${VITE_B3_CARTA_PILOT} \
    VITE_B3_WEB_ORDER_ENABLED=${VITE_B3_WEB_ORDER_ENABLED} \
    VITE_B3_USE_SAME_ORIGIN_PROXY=${VITE_B3_USE_SAME_ORIGIN_PROXY} \
    VITE_B3_QA_COMMERCE=${VITE_B3_QA_COMMERCE} \
    VITE_B3_GEOAPIFY_KEY=${VITE_B3_GEOAPIFY_KEY}
ENV VITE_B3_INSTAGRAM_URL=${VITE_B3_INSTAGRAM_URL} \
    VITE_B3_TIKTOK_URL=${VITE_B3_TIKTOK_URL} \
    VITE_B3_FACEBOOK_URL=${VITE_B3_FACEBOOK_URL}
RUN npm run check:static && npm run check && npm run build

FROM node:22-alpine AS maps-runtime
FROM nginx:1.27-alpine
RUN apk add --no-cache libstdc++
COPY --from=maps-runtime /usr/local/bin/node /usr/local/bin/node
COPY server/b3-maps*.mjs /opt/
COPY scripts/start-b3-web.sh /opt/start-b3-web.sh
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/ /usr/share/nginx/html/
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
CMD ["sh", "/opt/start-b3-web.sh"]
