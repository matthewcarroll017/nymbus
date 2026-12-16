import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppDispatch, useAppState } from '../context/AppContext';
import { evaluateEligibility } from '../engine/eligibilityEngine';
import { DEFAULT_CONFIG } from '../config/eligibility.config';
import ImpactBadge from '../components/results/ImpactBadge';
import NarrativeBlock from '../components/results/NarrativeBlock';
import BackButton from '../components/shared/BackButton';
import RestartButton from '../components/shared/RestartButton';
import { formatOptionName, optionDescription } from '../utils/formatting';
import { usePageTitle } from '../utils/usePageTitle';
import type { OptionType, SituationContext } from '../types';

const OPTION_TYPES: OptionType[] = [
  'skip-a-pay',
  'deferral',
  'refinance',
  'cash-out-refi',
  'hardship',
];

const primaryBtn =
  'inline-flex w-full items-center justify-center rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 sm:w-auto';

export function OptionDetailPage() {
  const { optionType } = useParams<{ optionType: string }>();
  const { eligibleOptions, situation, loan, groqNarrative, groqStatus } = useAppState();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const knownType = OPTION_TYPES.find((t) => t === optionType);
  const option = eligibleOptions?.find((o) => o.type === knownType);
  const name = knownType ? formatOptionName(knownType) : 'Option details';

  const [months, setMonths] = useState<'2' | '3' | ''>('');
  const [skipCount, setSkipCount] = useState('');
  const [error, setError] = useState('');

  usePageTitle(option ? name : 'Option details');

  const needsSkipCount =
    !!option &&
    (option.type === 'skip-a-pay' || option.type === 'deferral') &&
    !!situation &&
    !Number.isInteger(situation.skipPayUsedCount);
  const needsMonths =
    !!option && option.type === 'deferral' && !!situation && situation.deferralMonths === undefined;
  const pending = needsSkipCount ? 'skip' : needsMonths ? 'months' : 'none';

  // Focus the heading on mount and whenever the view changes (question -> detail).
  useEffect(() => {
    headingRef.current?.focus();
  }, [pending, !!option]);

  const goBack = () => navigate('/results');

  const applySituation = (updated: SituationContext) => {
    dispatch({ type: 'SET_SITUATION_CONTEXT', payload: updated });
    if (loan) {
      dispatch({
        type: 'SET_ELIGIBLE_OPTIONS',
        payload: evaluateEligibility(loan, updated, DEFAULT_CONFIG),
      });
    }
  };

  const submitMonths = (e: FormEvent) => {
    e.preventDefault();
    if (months !== '2' && months !== '3') {
      setError('Please choose 2 or 3 months so we can show you accurate numbers.');
      return;
    }
    if (!situation) return;
    const value = months === '2' ? 2 : 3;
    setError('');
    // Reducer stores the answer; engine re-run uses the same updated situation.
    dispatch({ type: 'SET_DEFERRAL_MONTHS', payload: value });
    if (loan) {
      dispatch({
        type: 'SET_ELIGIBLE_OPTIONS',
        payload: evaluateEligibility(loan, { ...situation, deferralMonths: value }, DEFAULT_CONFIG),
      });
    }
  };

  const submitSkipCount = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(skipCount);
    if (skipCount === '' || !Number.isInteger(n) || n < 0) {
      setError('Please enter a whole number, like 0, 1 or 2.');
      return;
    }
    if (!situation) return;
    setError('');
    applySituation({ ...situation, skipPayUsedCount: n });
  };

  const footer = (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <BackButton onClick={goBack} label="Back to your options" />
      <RestartButton />
    </div>
  );

  if (!option || !situation) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none">
          That option isn&apos;t available
        </h1>
        <p className="mt-3 text-slate-700">
          Based on what you&apos;ve shared, this option isn&apos;t available right now. You can head
          back to see the options that are a good fit for you.
        </p>
        {footer}
      </div>
    );
  }

  const radio =
    'flex cursor-pointer items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-800 has-[:checked]:border-sky-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500';

  if (pending === 'months') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none">
          {name}
        </h1>
        <form onSubmit={submitMonths} className="mt-6" noValidate>
          <fieldset>
            <legend className="text-lg font-medium text-slate-900">
              How many months would you like to defer?
            </legend>
            <p className="mt-1 text-sm text-slate-600">
              Pick the length that feels right for you. We&apos;ll update the numbers to match.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {(['2', '3'] as const).map((m) => (
                <label key={m} className={radio}>
                  <input
                    type="radio"
                    name="deferralMonths"
                    value={m}
                    checked={months === m}
                    onChange={() => {
                      setMonths(m);
                      setError('');
                    }}
                    className="h-4 w-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                  />
                  {m} months
                </label>
              ))}
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" className={`${primaryBtn} mt-5`}>
            See my deferral details
          </button>
        </form>
        {footer}
      </div>
    );
  }

  if (pending === 'skip') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none">
          {name}
        </h1>
        <form onSubmit={submitSkipCount} className="mt-6" noValidate>
          <label htmlFor="skipPayUsedCount" className="block text-lg font-medium text-slate-900">
            In the past 12 months, how many times have you skipped a payment?
          </label>
          <input
            id="skipPayUsedCount"
            type="number"
            min={0}
            inputMode="numeric"
            value={skipCount}
            onChange={(e) => {
              setSkipCount(e.target.value);
              setError('');
            }}
            aria-describedby={error ? 'skip-error' : undefined}
            className="mt-3 w-28 rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          />
          {error && (
            <p id="skip-error" role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <div>
            <button type="submit" className={`${primaryBtn} mt-5`}>
              Continue
            </button>
          </div>
        </form>
        {footer}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none">
        {name}
      </h1>
      {option.type === 'deferral' && situation.deferralMonths && (
        <p className="mt-2 text-sm text-slate-600">
          Showing a {situation.deferralMonths}-month deferral.
        </p>
      )}
      <div className="mt-6">
        <ImpactBadge impact={option.impact} isFeeWaived={option.isFeeWaived} />
      </div>
      <div className="mt-4">
        <NarrativeBlock
          narrative={groqNarrative?.narratives?.[option.type]}
          fallback={optionDescription(option.type)}
          status={groqStatus}
        />
      </div>
      <div className="mt-6">
        <button
          type="button"
          className={primaryBtn}
          onClick={() => {
            dispatch({ type: 'SET_SELECTED_OPTION', payload: option.type });
            navigate('/submit');
          }}
        >
          Choose this option
        </button>
      </div>
      {footer}
    </div>
  );
}

export default OptionDetailPage;
