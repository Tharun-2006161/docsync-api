# ---- Build Stage ----
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependency manifests first for layer caching
COPY package.json package-lock.json* ./

# Install production dependencies only
RUN npm ci --omit=dev

# ---- Production Stage ----
FROM node:20-alpine

WORKDIR /app

# Create non-root user for security
RUN addgroup -S docsync && adduser -S docsync -G docsync

# Copy built node_modules from builder
COPY --from=builder /app/node_modules ./node_modules

# Copy application source
COPY package.json ./
COPY src/ ./src/
COPY scripts/ ./scripts/

# Switch to non-root user
USER docsync

EXPOSE 5000

CMD ["node", "src/server.js"]
