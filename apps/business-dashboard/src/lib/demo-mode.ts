/**
 * Demo mode utilities for running the dashboard without a backend
 */

/**
 * Check if the app is running in demo mode
 * Demo mode is enabled when NEXT_PUBLIC_DEMO_MODE is true,
 * but never in production to prevent accidental exposure
 */
export const isDemoMode = (): boolean => {
  return (
    process.env.NEXT_PUBLIC_DEMO_MODE === 'true' &&
    process.env.NODE_ENV !== 'production'
  );
};

/**
 * Check if we should use mock data
 * This is true in demo mode or when there's no tenant ID (user not logged in)
 */
export const shouldUseMockData = (tenantId: string | null | undefined): boolean => {
  return !tenantId || isDemoMode();
};

/**
 * Simulate network delay for realistic demo experience
 * @param ms - Delay in milliseconds (default: 500ms)
 */
export const demoDelay = (ms = 500): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Generate a unique ID for demo mode entities
 */
export const generateDemoId = (prefix = 'demo'): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Get a random element from an array
 */
export const randomFrom = <T>(array: T[]): T => {
  return array[Math.floor(Math.random() * array.length)];
};

/**
 * Get a random number within a range
 */
export const randomBetween = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

/**
 * Generate a random date within the past N days
 */
export const randomPastDate = (daysAgo: number): Date => {
  const now = new Date();
  const pastMs = randomBetween(0, daysAgo * 24 * 60 * 60 * 1000);
  return new Date(now.getTime() - pastMs);
};

/**
 * Generate a random date within the next N days
 */
export const randomFutureDate = (daysAhead: number): Date => {
  const now = new Date();
  const futureMs = randomBetween(0, daysAhead * 24 * 60 * 60 * 1000);
  return new Date(now.getTime() + futureMs);
};
