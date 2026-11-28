# One image per data service: docker build --build-arg APP=knowledge-service .
ARG APP=knowledge-service

# --- build ---
FROM node:24-bookworm-slim AS build
ARG APP
WORKDIR /app
COPY package*.json ./
# Skip install scripts (native watchers). gRPC types come generated from the common-proto submodule.
RUN npm ci --ignore-scripts
COPY . .
RUN npx prisma generate --config apps/${APP}/prisma.config.ts \
 && npx nest build ${APP}

# --- runtime ---
FROM node:24-bookworm-slim
ARG APP
ENV APP=${APP} NODE_ENV=production
# openssl: used by Prisma's schema engine for TLS detection.
RUN apt-get update && apt-get install -y --no-install-recommends openssl \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
# Only Prisma's install scripts are needed: they fetch the schema engine that runs migrations.
RUN npm ci --omit=dev --ignore-scripts \
 && npm rebuild prisma @prisma/engines \
 && npm cache clean --force
COPY --from=build /app/dist/apps/${APP} ./dist
COPY common-proto/proto ./common-proto/proto
COPY apps/${APP}/prisma.config.ts ./apps/${APP}/prisma.config.ts
COPY apps/${APP}/prisma ./apps/${APP}/prisma
USER node
# Apply pending migrations, then start. migrate deploy never resets data.
# exec: node becomes PID 1 and receives SIGTERM for a clean shutdown.
CMD ["sh", "-c", "npx prisma migrate deploy --config apps/$APP/prisma.config.ts && exec node dist/apps/$APP/src/main.js"]
