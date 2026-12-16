import { useState } from 'react';
import type { SituationContext } from '../../types';
import { ChoiceGroup, StepFrame, StepIcons } from './fields';

export interface StepPaymentsAtRiskProps {
  value: SituationContext['paymentsAtRisk'] | undefined;
  onChange: (value: SituationContext['paymentsAtRisk']) => void;
  onNext: () => void;
  error?: string | null;
  nextLabel?: string;
}

export function StepPaymentsAtRisk({
  value,
  onChange,
  onNext,
  error,
  nextLabel,
}: StepPaymentsAtRiskProps) {
  const [local, setLocal] = useState<string | null>(null);
  const submit = () => {
    if (!value) return setLocal('Please choose the closest answer.');
    setLocal(null);
    onNext();
  };
  return (
    <StepFrame
      title="How many payments are you worried about?"
      icon={StepIcons.horizon}
      onSubmit={submit}
      nextLabel={nextLabel}
    >
      <ChoiceGroup
        srLegend
        legend="Payments at risk"
        hint="A best guess is fine. This tells us whether a short break or a longer-term change would help more."
        value={value}
        onChange={(v) => {
          setLocal(null);
          onChange(v);
        }}
        error={error ?? local}
        options={[
          { value: 'one', label: 'Just this one' },
          { value: 'two-to-three', label: 'Two to three' },
          { value: 'four-or-more', label: 'Four or more' },
        ]}
      />
    </StepFrame>
  );
}
