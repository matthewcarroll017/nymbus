import { useState } from 'react';
import type { LoanContext } from '../../types';
import {
  validateBalance,
  validateAnnualRate,
  validateMonthlyPayment,
  validateRemainingPayments,
  validateOriginalTermMonths,
  validateLoanContextCrossField,
} from '../../utils/validation';
import { NumberField, StepFrame, StepIcons, YesNoGroup } from './fields';

/** Fields collected by this step. */
export type LoanDetailsValue = Partial<
  Pick<
    LoanContext,
    'balance' | 'annualRate' | 'monthlyPayment' | 'remainingPayments' | 'originalTermMonths' | 'hasAutopay'
  >
>;

export interface StepLoanDetailsProps {
  /**
   * Current values. `annualRate` is a DECIMAL (0.069 = 6.9%), matching LoanContext.
   * The component displays and accepts a percent and converts on change.
   */
  value: LoanDetailsValue;
  /** Receives a partial patch for the field(s) that changed; merge it into state. */
  onChange: (patch: LoanDetailsValue) => void;
  /** Called on submit only when every field is valid. */
  onNext: () => void;
}

type Field = keyof LoanDetailsValue;

const validators: Record<Field, (v: LoanDetailsValue) => string | null> = {
  balance: (v) => validateBalance(v.balance ?? NaN),
  annualRate: (v) => validateAnnualRate(v.annualRate ?? NaN),
  monthlyPayment: (v) => validateMonthlyPayment(v.monthlyPayment ?? NaN),
  remainingPayments: (v) => validateRemainingPayments(v.remainingPayments ?? NaN),
  originalTermMonths: (v) => validateOriginalTermMonths(v.originalTermMonths ?? NaN),
  hasAutopay: (v) => (v.hasAutopay === undefined ? 'Please let us know if autopay is on.' : null),
};

const fields = Object.keys(validators) as Field[];

export function StepLoanDetails({ value, onChange, onNext }: StepLoanDetailsProps) {
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});

  // Cross-field errors (e.g. payment > balance) are caught HERE, on the step
  // where the numbers live, rather than at the end of the flow — so the borrower
  // sees the specific, plain-language reason right next to the fields involved.
  const crossField = validateLoanContextCrossField(value);
  const err = (f: Field) => {
    if (!touched[f]) return null;
    return validators[f](value) ?? (crossField as Record<string, string | undefined>)[f] ?? null;
  };
  const touch = (f: Field) => () => setTouched((t) => ({ ...t, [f]: true }));

  const submit = () => {
    setTouched(Object.fromEntries(fields.map((f) => [f, true])));
    const singleFieldsValid = fields.every((f) => validators[f](value) === null);
    const crossFieldValid = Object.keys(validateLoanContextCrossField(value)).length === 0;
    if (singleFieldsValid && crossFieldValid) onNext();
  };

  return (
    <StepFrame title="Tell us about your loan" icon={StepIcons.details} onSubmit={submit}>
      <p className="text-slate-600">
        You can find these on your latest statement. Rough numbers are okay.
      </p>
      <div className="space-y-5">
        <NumberField
          label="Current loan balance"
          hint="What you still owe today. This helps us estimate costs for each option."
          prefix="$"
          value={value.balance}
          onChange={(v) => onChange({ balance: v })}
          onBlur={touch('balance')}
          error={err('balance')}
        />
        <NumberField
          label="Interest rate (APR)"
          hint="Your yearly rate, like 6.9. It's on your statement or loan agreement."
          suffix="%"
          value={value.annualRate}
          toDisplay={(n) => n * 100}
          fromDisplay={(n) => Number((n / 100).toFixed(6))}
          onChange={(v) => onChange({ annualRate: v })}
          onBlur={touch('annualRate')}
          error={err('annualRate')}
        />
        <NumberField
          label="Monthly payment"
          hint="The amount you pay each month right now."
          prefix="$"
          value={value.monthlyPayment}
          onChange={(v) => onChange({ monthlyPayment: v })}
          onBlur={touch('monthlyPayment')}
          error={err('monthlyPayment')}
        />
        <NumberField
          label="Payments left"
          hint="How many monthly payments remain until the loan is paid off."
          inputMode="numeric"
          step="1"
          value={value.remainingPayments}
          onChange={(v) => onChange({ remainingPayments: v })}
          onBlur={touch('remainingPayments')}
          error={err('remainingPayments')}
        />
        <NumberField
          label="Original loan length (months)"
          hint="The total term when you first took out the loan. We use it to see how long you've had it."
          inputMode="numeric"
          step="1"
          value={value.originalTermMonths}
          onChange={(v) => onChange({ originalTermMonths: v })}
          onBlur={touch('originalTermMonths')}
          error={err('originalTermMonths')}
        />
        <YesNoGroup
          legend="Is autopay turned on?"
          hint="Some options work differently if payments come out automatically."
          value={value.hasAutopay}
          onChange={(v) => onChange({ hasAutopay: v })}
          error={err('hasAutopay')}
        />
      </div>
    </StepFrame>
  );
}
