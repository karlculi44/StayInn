FROM node:24-bookworm-slim AS build
WORKDIR /app

ARG VITE_API_URL
ARG VITE_PROFILE_IMAGE_MAX_SIZE_MB=5
ENV VITE_API_URL=${VITE_API_URL}
ENV VITE_PROFILE_IMAGE_MAX_SIZE_MB=${VITE_PROFILE_IMAGE_MAX_SIZE_MB}

COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:1.29-alpine AS runtime
ENV NGINX_ENVSUBST_FILTER=^API_PROXY_TARGET$
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 10000
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:10000/ || exit 1

