# =============================================================================
# VECTERAI Knowledge Service - Production Dockerfile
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
COPY apps/knowledge-service/package.json ./apps/knowledge-service/
COPY packages/database/package.json ./packages/database/
COPY packages/shared-types/package.json ./packages/shared-types/

# Install all dependencies (including devDependencies for building)
RUN npm ci --legacy-peer-deps

# -----------------------------------------------------------------------------
# Stage 2: Build
# -----------------------------------------------------------------------------
FROM node:20-alpine AS builder

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy source code
COPY . .

# Generate Prisma client
RUN npx prisma generate --schema=packages/database/prisma/schema.prisma

# Build the knowledge-service application using Nx
RUN npx nx build knowledge-service --configuration=production

# Prune dependencies and copy workspace modules for production
RUN npx nx run knowledge-service:prune

# -----------------------------------------------------------------------------
# Stage 3: Production Runtime
# -----------------------------------------------------------------------------
FROM node:20-alpine AS runner

# Add labels for image metadata
LABEL org.opencontainers.image.title="VECTERAI Knowledge Service"
LABEL org.opencontainers.image.description="NestJS Knowledge Microservice for VECTERAI Platform"
LABEL org.opencontainers.image.vendor="VECTERAI"
LABEL org.opencontainers.image.source="https://github.com/vecterai/vecterai"

# Install runtime dependencies only
RUN apk add --no-cache \
    dumb-init \
    curl \
    && rm -rf /var/cache/apk/*

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nestjs

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV PORT=3004

# Copy built application from builder stage
COPY --from=builder --chown=nestjs:nodejs /app/apps/knowledge-service/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/knowledge-service/dist/package.json ./package.json
COPY --from=builder --chown=nestjs:nodejs /app/apps/knowledge-service/dist/package-lock.json ./package-lock.json

# Copy workspace modules (internal packages)
COPY --from=builder --chown=nestjs:nodejs /app/apps/knowledge-service/dist/workspace_modules ./workspace_modules

# Copy Prisma schema and generated client
COPY --from=builder --chown=nestjs:nodejs /app/packages/database/prisma ./prisma
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nestjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Install production dependencies only
RUN npm ci --only=production --legacy-peer-deps \
    && npm cache clean --force

# Switch to non-root user
USER nestjs

# Expose the service port
EXPOSE 3004

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:3004/health || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the application
CMD ["node", "dist/main.js"]
