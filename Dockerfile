# ==============================================================================
# Stage 1: Bundle browser ESM dependencies (Three.js, canvas-confetti) + prod mongodb
# ==============================================================================
FROM node:22-bookworm-slim AS frontend
WORKDIR /app

COPY package.json ./
COPY scripts/bundle-vendor.js ./scripts/
RUN npm install --no-audit --no-fund && node scripts/bundle-vendor.js

# Install ONLY the mongodb driver in a clean runtime folder for the Atlas bridge
RUN mkdir -p /mongo-runtime && cp package.json /mongo-runtime/ \
    && cd /mongo-runtime && npm install --no-audit --no-fund mongodb

# ==============================================================================
# Stage 2: Compile Native C++17 NovaCPP Release Binary
# ==============================================================================
FROM debian:bookworm-slim AS builder
ENV DEBIAN_FRONTEND=noninteractive
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential cmake libssl-dev pkg-config ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY CMakeLists.txt ./
COPY novacpp/ ./novacpp/
COPY src/ ./src/
COPY tools/ ./tools/
COPY render/ ./render/
COPY --from=frontend /app/render/dist ./render/dist

# Build Release binary without re-running npm inside CMake
RUN cmake -B build -DCMAKE_BUILD_TYPE=Release -DNOVACPP_SKIP_NPM_BUNDLE=ON \
    && cmake --build build --target NovaCPP --parallel "$(nproc)"

# ==============================================================================
# Stage 3: Minimal Production Runtime (Render / Railway / Fly.io ready)
# ==============================================================================
FROM node:22-bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libssl3 ca-certificates curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/build/NovaCPP ./NovaCPP
COPY --from=builder /app/render ./render
COPY src/assets/ ./src/assets/
COPY src/assets/ ./assets/
COPY scripts/mongo-bridge.mjs ./scripts/mongo-bridge.mjs
COPY scripts/start-prod.sh ./scripts/start-prod.sh
COPY --from=frontend /mongo-runtime/node_modules ./node_modules

RUN sed -i 's/\r$//' ./scripts/start-prod.sh && chmod +x ./NovaCPP ./scripts/start-prod.sh

ENV PORT=8080
ENV MONGO_BRIDGE_PORT=27018
ENV MONGODB_DB=albero_christmas
ENV UNLOCK_ISO=2026-12-25T22:00:00+05:30

EXPOSE 8080
CMD ["./scripts/start-prod.sh"]
