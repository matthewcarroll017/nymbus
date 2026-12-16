import { useState } from 'react';
import { NumberField, StepFrame } from './fields';

export interface StepSkipPayUsageProps {
  /** Skip-a-pays/deferrals used in the past 12 months. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  onNext: () => void;
  error?: string | null;
}

function validate(v: number | undefined): string | null {
  return v !== undefined && Number.isInteger(v) && v >= 0 && v <= 12
    ? null
    : 'Please enter a whole number from 0 to 12. Enter 0 if you haven\u2019t used any.';
}

export function StepSkipPayUsage({ value, onChange, onNext, error }: StepSkipPayUsageProps) {
  const [touched, setTouched] = useState(false);
  const submit = () => {
    setTouched(true);
    if (validate(value) === null) onNext();
  };
  return (
    <StepFrame title="Have you skipped or deferred payments recently?" onSubmit={submit}>
      <NumberField
        label="Skip-a-pays or deferrals in the past 12 months"
        hint="There's no wrong answer. Some options have limits on how often they can be used, so we need to check."
        inputMode="numeric"
        step="1"
        min={0}
        value={value}
        onChange={onChange}
        onBlur={() => setTouched(true)}
        error={error ?? (touched ? validate(value) : null)}
      />
    </StepFrame>
  );
}
