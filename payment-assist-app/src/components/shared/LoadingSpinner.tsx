interface LoadingSpinnerProps {
  message?: string;
}

export default function LoadingSpinner({ message = 'Loading…' }: LoadingSpinnerProps) {
  return (
    <div className="flex items-center gap-3 text-slate-700">
      <span
        aria-hidden="true"
        className="inline-block h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-teal-600"
      />
      <span className="text-sm font-medium">{message}</span>
    </div>
  );
}

export { LoadingSpinner };
