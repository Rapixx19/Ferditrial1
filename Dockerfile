# =============================================================================
# VECTERAI API Gateway - Production Dockerfile
# =============================================================================
# Multi-stage build for optimized production image
# - Stage 1: Install dependencies
# - Stage 2: Build the application with Nx
# - Stage 3: Production runtime (minimal footprint)
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Dependencies
# -----------------------------------------------------------------------------
FROM node:20-alpine AS deps

# Install build dependencies for native modules
RUN apk add --no-cache libc6-compat python3 make g++

WORKDIR /app

# Copy package files for dependency installation
COPY package.json package-lock.json ./
COPY apps/api-gateway/package.json ./apps/api-gateway/
COPY packages/database/package.json ./packages/database/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/domain-voice/package.json ./packages/domain-voice/
COPY packages/domain-communications/package.json ./packages/domain-communications/

# Install all dependencies (including devDependencies for building)
RUN npm ci --legacy-peer-deps

# -----------------------------------------------------------------------------
# Stage 2: Build
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

# Increase Node.js memory limit for large TypeScript compilations
ENV NODE_OPTIONS="--max-old-space-size=4096"

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Generate Prisma client
RUN npx prisma generate --schema=packages/database/prisma/schema.prisma

# Build domain packages first (dependencies of api-gateway)
RUN npx nx build shared-types --skip-nx-cache || true
RUN npx nx build domain-voice --skip-nx-cache || true
RUN npx nx build domain-communications --skip-nx-cache || true

# Build the api-gateway application using Nx
RUN npx nx build api-gateway --configuration=production

# Prune dependencies and copy workspace modules for production
RUN npx nx run api-gateway:prune

# -----------------------------------------------------------------------------
# Stage 3: Production Runtime
# -----------------------------------------------------------------------------
FROM node:20-alpine AS runner

# Add labels for image metadata
LABEL org.opencontainers.image.title="VECTERAI API Gateway"
LABEL org.opencontainers.image.description="NestJS API Gateway for VECTERAI Platform"
LABEL org.opencontainers.image.vendor="VECTERAI"
LABEL org.opencontainers.image.source="https://github.com/vecterai/vecterai"

# Install runtime dependencies only
RUN apk add --no-cache \
    dumb-init \
    curl \
    openssl \
    && rm -rf /var/cache/apk/*

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nestjs

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=3000

# Copy built application from builder stage
COPY --from=builder --chown=nestjs:nodejs /app/apps/api-gateway/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/api-gateway/dist/package.json ./package.json
COPY --from=builder --chown=nestjs:nodejs /app/apps/api-gateway/dist/package-lock.json ./package-lock.json

# Copy Prisma schema and generated client
COPY --from=builder --chown=nestjs:nodejs /app/packages/database/prisma ./prisma
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Install production dependencies only
RUN npm install --omit=dev --legacy-peer-deps \
    && npm cache clean --force

# Copy workspace modules to node_modules AFTER npm install
# Remove any npm placeholder/empty @vecterai packages first, then copy the real ones
RUN rm -rf ./node_modules/@vecterai
COPY --from=builder --chown=nestjs:nodejs /app/apps/api-gateway/dist/workspace_modules/@vecterai ./node_modules/@vecterai

# Switch to non-root user
USER nestjs

# Expose the API port
EXPOSE 3000

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the application
CMD ["node", "dist/src/main.js"]
