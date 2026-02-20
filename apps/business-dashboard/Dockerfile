# =============================================================================
# VECTERAI Business Dashboard - Production Dockerfile
# =============================================================================
# Multi-stage build for optimized Next.js production image
# - Stage 1: Install dependencies
# - Stage 2: Build the application
# - Stage 3: Production runtime with standalone output
# =============================================================================

# -----------------------------------------------------------------------------
# Stage 1: Dependencies
# -----------------------------------------------------------------------------
FROM node:20-alpine AS deps

# Install build dependencies
RUN apk add --no-cache libc6-compat

WORKDIR /app

# Copy package files for dependency installation
COPY package.json package-lock.json ./
COPY apps/business-dashboard/package.json ./apps/business-dashboard/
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

# Set Next.js telemetry to disabled during build
ENV NEXT_TELEMETRY_DISABLED=1

# Build shared-types first (dependency), then the business-dashboard application
# This ensures @vecterai/shared-types is available for the dashboard build
RUN npx nx build shared-types && npx nx build business-dashboard --configuration=production

# -----------------------------------------------------------------------------
# Stage 3: Production Runtime
# -----------------------------------------------------------------------------
FROM node:20-alpine AS runner

# Add labels for image metadata
LABEL org.opencontainers.image.title="VECTERAI Business Dashboard"
LABEL org.opencontainers.image.description="Next.js Business Dashboard for VECTERAI Platform"
LABEL org.opencontainers.image.vendor="VECTERAI"
LABEL org.opencontainers.image.source="https://github.com/vecterai/vecterai"

# Install runtime dependencies
RUN apk add --no-cache \
    dumb-init \
    curl \
    && rm -rf /var/cache/apk/*

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

WORKDIR /app

# Set production environment
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001
ENV HOSTNAME="0.0.0.0"

# Copy public assets
COPY --from=builder /app/apps/business-dashboard/public ./public

# Set correct permissions for prerender cache
RUN mkdir -p .next
RUN chown nextjs:nodejs .next

# Copy standalone server and static files
# The standalone output includes a minimal server and required dependencies
COPY --from=builder --chown=nextjs:nodejs /app/apps/business-dashboard/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/apps/business-dashboard/.next/static ./apps/business-dashboard/.next/static

# Switch to non-root user
USER nextjs

# Expose the application port
EXPOSE 3001

# Health check - Next.js serves on the root by default
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:3001/ || exit 1

# Use dumb-init to handle signals properly
ENTRYPOINT ["dumb-init", "--"]

# Start the Next.js standalone server
CMD ["node", "apps/business-dashboard/server.js"]
