# --- build ---
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
# Generated gRPC types are committed, so no install scripts (protoc download) are needed.
RUN npm ci --ignore-scripts
COPY . .
RUN npm run build

# --- runtime ---
FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY proto ./proto
EXPOSE 50051
USER node
CMD ["node", "dist/main.js"]
