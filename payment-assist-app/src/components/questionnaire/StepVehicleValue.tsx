import { useState } from 'react';
import { validateVehicleValue } from '../../utils/validation';
import { NumberField, StepFrame, StepIcons } from './fields';

export interface StepVehicleValueProps {
  /** Estimated vehicle value in USD. */
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Current loan balance, needed to validate that value > balance. */
  balance: number;
  /** Called on submit only when valid. */
  onNext: () => void;
  /** Optional externally supplied error (overrides local). */
  error?: string | null;
}

export function StepVehicleValue({ value, onChange, balance, onNext, error }: StepVehicleValueProps) {
  const [touched, setTouched] = useState(false);
  const local = touched ? validateVehicleValue(value ?? NaN, balance) : null;
  const submit = () => {
    setTouched(true);
    if (validateVehicleValue(value ?? NaN, balance) === null) onNext();
  };
  return (
    <StepFrame title="About how much is your vehicle worth?" icon={StepIcons.vehicle} onSubmit={submit}>
      <NumberField
        label="Estimated vehicle value"
        hint="A rough guess is fine. Sites like Kelley Blue Book can help. We use it to see if refinancing could work for you."
        prefix="$"
        value={value}
        onChange={onChange}
        onBlur={() => setTouched(true)}
        error={error ?? local}
      />
    </StepFrame>
  );
}
