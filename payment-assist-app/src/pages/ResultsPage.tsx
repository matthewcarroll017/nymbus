import { useEffect, useRef } from 'react';
import { useAppDispatch, useAppState } from '../context/AppContext';
import { buildPrompt, fetchNarrative } from '../engine/groqClient';
import OptionCard from '../components/results/OptionCard';
import RestartButton from '../components/shared/RestartButton';
import usePageTitle from '../utils/usePageTitle';

const GROQ_TIMEOUT_MS = 10_000;

export function ResultsPage() {
  usePageTitle('Your Options');
  const state = useAppState();
  const dispatch = useAppDispatch();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  // Fetch narratives once on mount. Cleanup cancels the timer and the request.
  useEffect(() => {
    if (!state.eligibleOptions || state.groqStatus === 'success') return;

    const controller = new AbortController();
    let cancelled = false; // true after unmount: ignore the aborted result
    const timeoutId = setTimeout(() => controller.abort(), GROQ_TIMEOUT_MS);

    dispatch({ type: 'SET_GROQ_STATUS', payload: 'loading' });
    fetchNarrative(buildPrompt(state), state.eligibleOptions, controller.signal).then(
      (result) => {
        clearTimeout(timeoutId);
        if (cancelled) return;
        dispatch({ type: 'SET_GROQ_NARRATIVE', payload: result });
        dispatch({ type: 'SET_GROQ_STATUS', payload: result.status });
      },
    );

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      controller.abort();
    };
    // Intentionally run once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const options = [...(state.eligibleOptions ?? [])].sort((a, b) => a.rank - b.rank);
  const onlyHardship = options.length === 1 && options[0].type === 'hardship';
  const isPastDue = state.situation?.isCurrentOnPayments === false;
  const { groqStatus, groqNarrative } = state;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <header className="space-y-3">
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="text-2xl font-semibold text-slate-900 focus:outline-none"
        >
          {isPastDue ? "Let's find a way forward together" : 'Here are options that could help you'}
        </h1>
        <p className="text-slate-700">
          {isPastDue
            ? "We know this can be a hard time, and you've taken a good step by looking at your options. Support is available, and the Hardship Program is a positive path forward that our team can walk through with you."
            : "Based on what you've told us, these are the options available to you, starting with the one we think fits best. Take your time and choose what feels right."}
        </p>
      </header>

      {onlyHardship && (
        <div
          role="note"
          className="rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900"
        >
          Some standard options, like Skip-a-Pay, deferral, and refinancing, aren't available for
          your loan right now. Our Hardship Program is designed for situations like yours, and
          it's a good path to take. Choose it below, and our team will contact you to talk
          through the next steps.
        </div>
      )}

      {/*
        Accessibility live region for the narrative fetch. The LOADING state is
        intentionally a small inline line (not a big spinner block) so it doesn't
        look like the narrative will land here — the actual summaries stream into
        each option card below, where a per-card placeholder shows instead.
      */}
      <div aria-live="polite" aria-atomic="true">
        {groqStatus === 'loading' && (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <span
              aria-hidden="true"
              className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-teal-600"
            />
            Adding a plain-language summary to each option…
          </p>
        )}
        {groqStatus === 'error' && (
          <p
            role="note"
            className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
          >
            We couldn't load the plain-language summaries right now, but your options and their
            details are shown below.
          </p>
        )}
      </div>

      <ul className="space-y-4">
        {options.map((option) => (
          <li key={option.type}>
            <OptionCard
              option={option}
              narrative={groqNarrative?.narratives?.[option.type]}
              narrativeStatus={groqStatus}
            />
          </li>
        ))}
      </ul>

      {/*
        A single, quiet aside shown once at the end — not repeated per option.
        Only relevant when the borrower is current (a due-date change applies to
        the NEXT cycle, so it isn't a fix for an already-missed payment).
      */}
      {!isPastDue && (
        <p className="text-sm text-slate-500">
          Tip: once you&rsquo;ve handled this payment, you can also ask to move your monthly due
          date to better line up with your payday.
        </p>
      )}

      <div>
        <RestartButton />
      </div>
    </div>
  );
}

export default ResultsPage;
