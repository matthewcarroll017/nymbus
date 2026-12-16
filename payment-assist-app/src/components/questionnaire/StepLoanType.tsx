import { useState } from 'react';
import type { LoanContext } from '../../types';
import { ChoiceGroup, StepFrame, StepIcons } from './fields';

export interface StepLoanTypeProps {
  value: LoanContext['loanType'] | undefined;
  onChange: (value: LoanContext['loanType']) => void;
  /** Called when the user submits with a valid selection. */
  onNext: () => void;
  /** Optional externally supplied error (overrides local). */
  error?: string | null;
}

export function StepLoanType({ value, onChange, onNext, error }: StepLoanTypeProps) {
  const [local, setLocal] = useState<string | null>(null);
  const submit = () => {
    if (!value) return setLocal('Please choose the type of loan you have.');
    setLocal(null);
    onNext();
  };
  return (
    <StepFrame title="What kind of loan is this?" icon={StepIcons.loanType} onSubmit={submit}>
      <ChoiceGroup
        srLegend
        legend="Loan type"
        hint="We ask so we can show you the options that fit your loan. You can change this later."
        value={value}
        onChange={(v) => {
          setLocal(null);
          onChange(v);
        }}
        error={error ?? local}
        options={[
          { value: 'auto', label: 'Auto loan' },
          { value: 'personal', label: 'Personal loan' },
        ]}
      />
    </StepFrame>
  );
}
