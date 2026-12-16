interface ProgressBarProps {
  currentStep: number;
  totalSteps: number;
}

export default function ProgressBar({ currentStep, totalSteps }: ProgressBarProps) {
  const percent =
    totalSteps > 0
      ? Math.min(100, Math.max(0, (currentStep / totalSteps) * 100))
      : 0;
  const label = `Step ${currentStep} of ${totalSteps}`;

  return (
    <div className="w-full">
      <p className="mb-2 text-sm font-medium text-slate-700">{label}</p>
      <div
        role="progressbar"
        aria-valuenow={currentStep}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        aria-label={label}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-200"
      >
        <div
          className="h-full rounded-full bg-teal-600 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export { ProgressBar };
