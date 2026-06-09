# ── Stage 1: build ──────────────────────────────────────────────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# Build tools needed for native modules (argon2 compiles C++)
RUN apk add --no-cache python3 make g++

# Copy manifests first for layer caching
COPY package.json pnpm-lock.yaml ./

# Use npm instead of pnpm to avoid build script restrictions
RUN npm install --legacy-peer-deps

# Copy source and build
COPY . .
RUN npx prisma generate
RUN npm run build || (echo "Build failed, checking error..." && npx tsc --version && npx tsc 2>&1 | tail -20 && exit 1)
RUN ls -la dist/ && echo "dist/ exists with files"

# ── Stage 2: production ──────────────────────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

# Build tools needed for argon2 native compilation
RUN apk add --no-cache python3 make g++

COPY package.json pnpm-lock.yaml ./
RUN npm install --omit=dev --legacy-peer-deps

# Copy compiled output and Prisma artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/src ./src
COPY --from=builder /app/src/generated ./dist/src/generated
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts

EXPOSE 3000

# Run migrations then start the server
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/index.js"]

