/**
 * Health check endpoint for the Business Dashboard API
 * Used for monitoring, load balancer health checks, and deployment verification
 */
export async function GET() {
  return Response.json({
    status: 'healthy',
    service: 'business-dashboard',
    timestamp: new Date().toISOString(),
  });
}
