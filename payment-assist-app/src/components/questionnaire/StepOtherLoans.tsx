import { useState } from 'react';
import { StepFrame, YesNoGroup } from './fields';

export interface StepOtherLoansProps {
  value: boolean | undefined;
  onChange: (hasOtherLoans: boolean) => void;
  /** Label for the final submit button (default "See my options"). */
  nextLabel?: string;
  onNext: () => void;
  error?: string | null;
}

export function StepOtherLoans({
  value,
  onChange,
  onNext,
  error,
  nextLabel = 'See my options',
}: StepOtherLoansProps) {
  const [local, setLocal] = useState<string | null>(null);
  const submit = () => {
    if (value === undefined) return setLocal('Please choose yes or no.');
    setLocal(null);
    onNext();
  };
  return (
    <StepFrame title="Do you have other loans with us?" onSubmit={submit} nextLabel={nextLabel}>
      <YesNoGroup
        srLegend
        legend="Other loans"
        hint="Do you have other loans with us you're also worried about? If so, we can point you to help for those too."
        value={value}
        onChange={(v) => {
          setLocal(null);
          onChange(v);
        }}
        error={error ?? local}
      />
    </StepFrame>
  );
}
