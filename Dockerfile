# Stage 1: Build React + Tailwind frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /build/client
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

# Stage 2: Install production backend dependencies
FROM node:22-alpine AS backend-deps
WORKDIR /build/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

# Stage 3: Minimal production runtime (Node 22 native node:sqlite, zero native build tools)
FROM node:22-alpine AS runtime
WORKDIR /app

COPY package.json ./
COPY server ./server
COPY --from=backend-deps /build/server/node_modules ./server/node_modules
COPY --from=frontend-builder /build/client/dist ./client/dist

# Bundle open-source question bank (615 questions: 400 core + 15 revision + 200 Ch06-10 advanced) & distilled notes
# Kept separate from /app/data so mounting a persistent volume never hides seed files
COPY question_bank_200.json notes_*.md ./seed-data/
COPY data/official_mock_15.json data/revision_202612.json data/expanded_*.json data/advanced_ch06_10.json ./seed-data/data/

RUN mkdir -p /app/data && chown -R node:node /app

ENV NODE_ENV=production \
    PORT=3001 \
    DATA_DIR=/app/data \
    SEED_DATA_DIR=/app/seed-data \
    TZ=Asia/Shanghai

USER node

# Verify the bundled seed and frontend on each target architecture without baking a database into the image.
RUN test -s client/dist/index.html && DB_PATH=:memory: node server/seed.js

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3001}/api/health" >/dev/null 2>&1 || exit 1

CMD ["node", "server/index.js"]
