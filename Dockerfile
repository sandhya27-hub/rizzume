# syntax=docker/dockerfile:1

FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --no-audit --no-fund; \
    else \
      npm install --no-audit --no-fund; \
    fi

COPY . .
RUN npm run build

FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then \
      npm ci --omit=dev --no-audit --no-fund; \
    else \
      npm install --omit=dev --no-audit --no-fund; \
    fi

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.js ./server.js

# Writable directory for single-instance rate-limit counters (hashed IPs & integers only).
RUN mkdir -p /app/.data && chown -R node:node /app/.data

USER node
EXPOSE 8080

CMD ["node", "server.js"]
