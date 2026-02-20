export default function OnboardingLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="w-full max-w-2xl space-y-6 rounded-lg border bg-white p-8">
        {/* Progress bar skeleton */}
        <div className="h-2 w-full animate-pulse rounded-full bg-gray-200" />
        {/* Title skeleton */}
        <div className="h-8 w-64 animate-pulse rounded bg-gray-200" />
        {/* Content skeleton */}
        <div className="space-y-4">
          <div className="h-10 w-full animate-pulse rounded bg-gray-100" />
          <div className="h-10 w-full animate-pulse rounded bg-gray-100" />
          <div className="h-10 w-full animate-pulse rounded bg-gray-100" />
        </div>
        <div className="h-10 w-32 animate-pulse rounded bg-gray-200" />
      </div>
    </div>
  );
}
