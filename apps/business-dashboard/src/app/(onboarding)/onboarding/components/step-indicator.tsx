export function StepIndicator({ currentStep, totalSteps }: { currentStep: number; totalSteps: number }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-8">
      {Array.from({ length: totalSteps }, (_, i) => (
        <div
          key={i}
          className={`w-3 h-3 rounded-full transition-colors ${
            i + 1 === currentStep
              ? 'bg-primary'
              : i + 1 < currentStep
              ? 'bg-primary/50'
              : 'bg-slate-200'
          }`}
        />
      ))}
    </div>
  );
}
