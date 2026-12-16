import { useState } from 'react';
import { StepFrame, StepIcons, YesNoGroup } from './fields';

export interface StepPaymentStandingProps {
  /** true = current on payments, false = past due, undefined = unanswered. */
  value: boolean | undefined;
  onChange: (isCurrentOnPayments: boolean) => void;
  onNext: () => void;
  error?: string | null;
}

export function StepPaymentStanding({ value, onChange, onNext, error }: StepPaymentStandingProps) {
  const [local, setLocal] = useState<string | null>(null);
  const submit = () => {
    if (value === undefined) return setLocal('Please pick the one that fits best.');
    setLocal(null);
    onNext();
  };
  return (
    <StepFrame title="Where are your payments right now?" icon={StepIcons.standing} onSubmit={submit}>
      <YesNoGroup
        srLegend
        legend="Payment status"
        hint="Either answer is okay. It just helps us show options that fit where you are."
        value={value}
        onChange={(v) => {
          setLocal(null);
          onChange(v);
        }}
        yesLabel="I'm current on my payments"
        noLabel="I'm already past due"
        error={error ?? local}
      />
    </StepFrame>
  );
}
