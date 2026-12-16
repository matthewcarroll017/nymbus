interface NarrativeBlockProps {
  /** LLM-generated narrative for this option, if available. */
  narrative?: string;
  /** Deterministic built-in description, shown when the LLM narrative is absent. */
  fallback?: string;
  status: 'idle' | 'loading' | 'success' | 'error';
}

export default function NarrativeBlock({ narrative, fallback, status }: NarrativeBlockProps) {
  const text = narrative?.trim();

  // While narratives are loading, show a subtle placeholder IN the card, right
  // where the summary will land — so the borrower sees the copy arrive in place
  // rather than expecting it somewhere else on the page.
  if (!text && status === 'loading') {
    return (
      <div
        className="space-y-2 border-l-4 border-sky-100 bg-sky-50/40 px-4 py-3"
        aria-hidden="true"
        data-testid="narrative-loading"
      >
        <div className="h-3 w-11/12 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
      </div>
    );
  }

  // Prefer the LLM narrative; otherwise fall back to the built-in description so
  // a card is NEVER left empty (covers an API error or a model that skipped a
  // section). Only truly empty if neither is available.
  const display = text || fallback?.trim();
  if (!display) return null;

  return (
    <blockquote
      className="border-l-4 border-sky-200 bg-sky-50/60 px-4 py-3 text-sm leading-relaxed text-slate-700"
      data-testid="narrative-block"
    >
      {display}
    </blockquote>
  );
}
