import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

/**
 * Middleware for Business Dashboard
 *
 * Note: Since fly.dev is a public suffix, cookies cannot be shared between
 * vecterai-api.fly.dev and vecterai-business.fly.dev. Authentication is handled
 * entirely client-side via the AuthProvider context, which:
 * 1. Attempts to refresh the access token on mount (using httpOnly cookie on API domain)
 * 2. Redirects to /login if refresh fails
 * 3. Protected pages use useRequireAuth() hook for auth checks
 */
export function middleware(_request: NextRequest) {
  // All auth is handled client-side via AuthProvider
  // Just pass through all requests
  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon)
     * - public assets
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
