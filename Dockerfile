# The database schema is applied by ../archivecore-db-schema (Liquibase) before this
# service starts; this image only needs the generated Prisma client.

# --- build ---
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
# Skip install scripts (native watchers). gRPC types come generated from the common-proto submodule.
# @swc/core ships its native binary as an optional dependency, so it needs no install script.
RUN npm ci --ignore-scripts
COPY . .
RUN npx prisma generate && npx nest build

# --- runtime ---
FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
# dist holds the app, the generated Prisma client and the .proto assets.
COPY --from=build /app/dist ./dist
USER node
# exec: node becomes PID 1 and receives SIGTERM for a clean shutdown.
CMD ["sh", "-c", "exec node dist/app/main.js"]
