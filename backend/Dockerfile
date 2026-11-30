FROM node:24-bookworm-slim AS base
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

FROM base AS build
ENV NODE_ENV=development
ENV DATABASE_URL=postgresql://prisma:prisma@127.0.0.1:5432/prisma
COPY package*.json ./
COPY prisma.config.ts prisma.test.config.ts ./
COPY prisma ./prisma
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build \
    && npm prune --omit=dev

FROM base AS runtime
ENV PORT=5000
ENV HOST=0.0.0.0
ENV NODE_ENV=production

COPY --chown=node:node --from=build /app/package*.json ./
COPY --chown=node:node --from=build /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/dist ./dist
COPY --chown=node:node --from=build /app/prisma ./prisma
COPY --chown=node:node --from=build /app/prisma.config.ts ./prisma.config.ts
COPY --chown=node:node start-render.sh ./start-render.sh

RUN mkdir -p /app/uploads/profile-images /app/uploads/room-types \
    && chown node:node /app/uploads /app/uploads/profile-images /app/uploads/room-types

USER node
EXPOSE 5000
CMD ["node", "dist/server.js"]
