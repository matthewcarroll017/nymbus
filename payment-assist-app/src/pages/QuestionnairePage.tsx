import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch } from '../context/AppContext';
import { evaluateEligibility } from '../engine/eligibilityEngine';
import { DEFAULT_CONFIG } from '../config/eligibility.config';
import { validateLoanContext } from '../utils/validation';
import { usePageTitle } from '../utils/usePageTitle';
import type { LoanContext, SituationContext } from '../types';
import ProgressBar from '../components/shared/ProgressBar';
import BackButton from '../components/shared/BackButton';
import RestartButton from '../components/shared/RestartButton';
import { StepLoanType } from '../components/questionnaire/StepLoanType';
import {
  StepLoanDetails,
  type LoanDetailsValue,
} from '../components/questionnaire/StepLoanDetails';
import { StepVehicleValue } from '../components/questionnaire/StepVehicleValue';
import { StepPaymentStanding } from '../components/questionnaire/StepPaymentStanding';
import { StepPaymentsAtRisk } from '../components/questionnaire/StepPaymentsAtRisk';

type StepId =
  | 'loanType'
  | 'loanDetails'
  | 'vehicleValue'
  | 'paymentStanding'
  | 'paymentsAtRisk';

interface Draft {
  loanType?: LoanContext['loanType'];
  details: LoanDetailsValue;
  vehicleValue?: number;
  isCurrentOnPayments?: boolean;
  skipPayUsedCount?: number;
  paymentsAtRisk?: SituationContext['paymentsAtRisk'];
  hasOtherLoans?: boolean;
}

/**
 * Happy-path demo loans. For testing and demos: one click fills a complete,
 * eligible scenario and jumps to results. The auto preset has a low LTV
 * (vehicle worth far more than the balance) so Cash-Out Refinance qualifies.
 */
const DEMO_DRAFTS: Record<'auto' | 'personal', Draft> = {
  auto: {
    loanType: 'auto',
    details: {
      balance: 12000,
      annualRate: 0.069,
      monthlyPayment: 320,
      remainingPayments: 42,
      originalTermMonths: 60,
      hasAutopay: false,
    },
    vehicleValue: 19000,
    isCurrentOnPayments: true,
    skipPayUsedCount: 0,
    paymentsAtRisk: 'one',
    hasOtherLoans: false,
  },
  personal: {
    loanType: 'personal',
    details: {
      balance: 8000,
      annualRate: 0.115,
      monthlyPayment: 230,
      remainingPayments: 40,
      originalTermMonths: 48,
      hasAutopay: true,
    },
    isCurrentOnPayments: true,
    skipPayUsedCount: 0,
    paymentsAtRisk: 'two-to-three',
    hasOtherLoans: false,
  },
};

/**
 * Active ordered step list, derived from the draft on every render.
 *
 * To get the borrower to their options faster, two questions are intentionally
 * NOT in the main flow:
 *  - skip-pay usage count: collected only if/when the borrower opens the
 *    Skip-a-Pay or Deferral detail (progressive disclosure in OptionDetailPage),
 *    since it only affects those two options' eligibility.
 *  - "other loans of concern": it only enriches the narrative tone, so it
 *    defaults to false and is never asked up front.
 * This brings results ~2 steps sooner without changing any eligibility logic.
 */
function getActiveSteps(draft: Draft): StepId[] {
  const steps: StepId[] = ['loanType', 'loanDetails'];
  if (draft.loanType === 'auto') steps.push('vehicleValue');
  steps.push('paymentStanding', 'paymentsAtRisk');
  return steps;
}

export function QuestionnairePage() {
  usePageTitle('Your situation');
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [draft, setDraft] = useState<Draft>({ details: {} });
  const [stepId, setStepId] = useState<StepId>('loanType');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const steps = getActiveSteps(draft);
  // If the current step was dropped from the active list, fall back safely.
  const index = Math.max(0, steps.indexOf(stepId));
  const current = steps[index];

  // Move focus to the step container when the step changes (not on first mount).
  const wrapperRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    wrapperRef.current?.focus();
  }, [current]);

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const goNext = () => {
    const next = steps[index + 1];
    if (next) setStepId(next);
  };
  const goBack = () => {
    const prev = steps[index - 1];
    if (prev) setStepId(prev);
  };

  /** Validates a complete draft and, if good, commits it and navigates to results. */
  const submitDraft = (d: Draft): boolean => {
    const loan = {
      loanType: d.loanType,
      ...d.details,
      vehicleValue: d.loanType === 'auto' ? d.vehicleValue : undefined,
    } as LoanContext;

    const isCurrent = d.isCurrentOnPayments;
    const paymentsAtRisk = d.paymentsAtRisk;

    if (!d.loanType || isCurrent === undefined || !paymentsAtRisk) {
      setSubmitError(
        'It looks like a question still needs an answer. Please go back and take another look.',
      );
      return false;
    }
    if (Object.keys(validateLoanContext(loan)).length > 0) {
      setSubmitError(
        "We couldn't quite make sense of your loan details. Please go back and double-check the numbers, and we'll try again.",
      );
      return false;
    }

    const situation: SituationContext = {
      isCurrentOnPayments: isCurrent,
      skipPayUsedCount: isCurrent ? d.skipPayUsedCount ?? 0 : 0,
      paymentsAtRisk,
      hasOtherLoans: d.hasOtherLoans ?? false,
      deferralMonths: undefined,
    };

    setSubmitError(null);
    dispatch({ type: 'SET_LOAN_CONTEXT', payload: loan });
    dispatch({ type: 'SET_SITUATION_CONTEXT', payload: situation });
    dispatch({
      type: 'SET_ELIGIBLE_OPTIONS',
      payload: evaluateEligibility(loan, situation, DEFAULT_CONFIG),
    });
    navigate('/results');
    return true;
  };

  const finish = () => submitDraft(draft);

  /** Demo shortcut: load a known-good scenario and jump straight to results. */
  const loadDemo = (type: 'auto' | 'personal') => {
    const demo = DEMO_DRAFTS[type];
    setDraft(demo);
    submitDraft(demo);
  };

  function renderStep() {
    switch (current) {
      case 'loanType':
        return (
          <StepLoanType
            value={draft.loanType}
            onChange={(loanType) => update({ loanType })}
            onNext={goNext}
          />
        );
      case 'loanDetails':
        return (
          <StepLoanDetails
            value={draft.details}
            onChange={(patch) =>
              setDraft((d) => ({ ...d, details: { ...d.details, ...patch } }))
            }
            onNext={goNext}
          />
        );
      case 'vehicleValue':
        return (
          <StepVehicleValue
            value={draft.vehicleValue}
            onChange={(vehicleValue) => update({ vehicleValue })}
            balance={draft.details.balance ?? 0}
            onNext={goNext}
          />
        );
      case 'paymentStanding':
        return (
          <StepPaymentStanding
            value={draft.isCurrentOnPayments}
            onChange={(isCurrentOnPayments) => update({ isCurrentOnPayments })}
            onNext={goNext}
          />
        );
      case 'paymentsAtRisk':
        return (
          <StepPaymentsAtRisk
            value={draft.paymentsAtRisk}
            onChange={(paymentsAtRisk) => update({ paymentsAtRisk })}
            onNext={finish}
            nextLabel="See my options"
          />
        );
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="sr-only">Tell us about your situation</h1>
      <ProgressBar currentStep={index + 1} totalSteps={steps.length} />
      {index > 0 && <BackButton onClick={goBack} />}
      <div ref={wrapperRef} tabIndex={-1} className="outline-none">
        {renderStep()}
      </div>
      {submitError && (
        <p role="alert" className="text-sm text-red-700">
          {submitError}
        </p>
      )}

      {/* Demo shortcut — only on the first step. Jumps straight to results with a
          known-good scenario, for testing and walkthroughs. */}
      {index === 0 && (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-3">
          <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            Demo shortcut
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadDemo('auto')}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              Fill sample auto loan
            </button>
            <button
              type="button"
              onClick={() => loadDemo('personal')}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
            >
              Fill sample personal loan
            </button>
          </div>
        </div>
      )}

      <RestartButton />
    </div>
  );
}

export default QuestionnairePage;