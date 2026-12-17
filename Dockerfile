# Stage 1: Build client (Vite + React) and server (TypeScript)
FROM node:22-alpine AS builder
WORKDIR /app

COPY client/package*.json ./client/
COPY server/package*.json ./server/
RUN npm --prefix client install && npm --prefix server install

COPY shared ./shared
COPY client ./client
COPY server ./server

RUN npm --prefix client run build && npm --prefix server run build

# Stage 2: Minimal production runtime
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY server/package*.json ./server/
RUN npm --prefix server install --omit=dev

COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/server/dist ./server/dist

EXPOSE 8080
CMD ["node", "server/dist/server/src/index.js"]
