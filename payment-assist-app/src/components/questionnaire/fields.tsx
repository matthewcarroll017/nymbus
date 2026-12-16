import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

export const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2';

/* ------------------------------------------------------------------ */
/* Small decorative step icons (inline SVG, no external dependency).   */
/* Each is aria-hidden; the step heading carries the meaning.          */
/* ------------------------------------------------------------------ */

const svgBase = {
  viewBox: '0 0 24 24',
  className: 'h-5 w-5',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

export const StepIcons = {
  loanType: (
    <svg {...svgBase}>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  ),
  details: (
    <svg {...svgBase}>
      <path d="M8 3h8l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      <path d="M9 9h6M9 13h6M9 17h4" />
    </svg>
  ),
  vehicle: (
    <svg {...svgBase}>
      <path d="M3 13l2-5a2 2 0 0 1 2-1.3h10A2 2 0 0 1 19 8l2 5v5h-3M6 18H3v-5" />
      <circle cx="7.5" cy="17.5" r="1.8" />
      <circle cx="16.5" cy="17.5" r="1.8" />
    </svg>
  ),
  standing: (
    <svg {...svgBase}>
      <path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0z" />
      <path d="M9 12l2 2 4-5" />
    </svg>
  ),
  horizon: (
    <svg {...svgBase}>
      <path d="M3 18h18M6 18V9m4 9V5m4 13v-6m4 6V8" />
    </svg>
  ),
};

/** Wraps a step: one <form>, heading, children, and a Continue button. */
export function StepFrame({
  title,
  icon,
  children,
  onSubmit,
  nextLabel = 'Continue',
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  onSubmit: () => void;
  nextLabel?: string;
}) {
  const handle = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  return (
    <form onSubmit={handle} noValidate className="space-y-6">
      <div className="flex items-center gap-3">
        {icon && (
          <span
            aria-hidden="true"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700"
          >
            {icon}
          </span>
        )}
        <h2 className="text-2xl font-semibold text-slate-800">{title}</h2>
      </div>
      {children}
      <button
        type="submit"
        className={`w-full rounded-lg bg-sky-700 px-4 py-3 text-base font-medium text-white hover:bg-sky-800 sm:w-auto ${focusRing}`}
      >
        {nextLabel}
      </button>
    </form>
  );
}

export function Hint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="text-sm text-slate-600">
      {children}
    </p>
  );
}

export function ErrorText({ id, error }: { id: string; error?: string | null }) {
  return error ? (
    <p id={id} role="alert" className="mt-1 text-sm text-red-700">
      {error}
    </p>
  ) : null;
}

export interface ChoiceOption<T extends string | boolean> {
  value: T;
  label: string;
}

/** Accessible radio group rendered as a segmented control. */
export function ChoiceGroup<T extends string | boolean>({
  legend,
  hint,
  options,
  value,
  onChange,
  error,
  srLegend = false,
}: {
  legend: string;
  hint: string;
  options: ChoiceOption<T>[];
  value: T | undefined;
  onChange: (v: T) => void;
  error?: string | null;
  srLegend?: boolean;
}) {
  const uid = useId();
  const hintId = `${uid}-hint`;
  const errId = `${uid}-err`;
  return (
    <fieldset
      aria-describedby={error ? `${hintId} ${errId}` : hintId}
      aria-invalid={error ? true : undefined}
      className="space-y-2"
    >
      <legend className={srLegend ? 'sr-only' : 'mb-1 text-base font-medium text-slate-800'}>
        {legend}
      </legend>
      <Hint id={hintId}>{hint}</Hint>
      <div className="flex flex-col gap-2 sm:flex-row">
        {options.map((o) => {
          const id = `${uid}-${String(o.value)}`;
          const checked = value === o.value;
          return (
            <div key={String(o.value)} className="flex-1">
              <input
                type="radio"
                id={id}
                name={uid}
                className="peer sr-only"
                checked={checked}
                onChange={() => onChange(o.value)}
              />
              <label
                htmlFor={id}
                className={`block cursor-pointer rounded-lg border px-4 py-3 text-center text-base peer-focus-visible:ring-2 peer-focus-visible:ring-sky-600 peer-focus-visible:ring-offset-2 ${
                  checked
                    ? 'border-sky-700 bg-sky-50 font-medium text-sky-900'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {o.label}
              </label>
            </div>
          );
        })}
      </div>
      <ErrorText id={errId} error={error} />
    </fieldset>
  );
}

export function YesNoGroup(props: {
  legend: string;
  hint: string;
  value: boolean | undefined;
  onChange: (v: boolean) => void;
  error?: string | null;
  yesLabel?: string;
  noLabel?: string;
  srLegend?: boolean;
}) {
  const { yesLabel = 'Yes', noLabel = 'No', ...rest } = props;
  return (
    <ChoiceGroup<boolean>
      {...rest}
      options={[
        { value: true, label: yesLabel },
        { value: false, label: noLabel },
      ]}
    />
  );
}

/**
 * Numeric text-entry field (type="number", inputMode="decimal"/"numeric").
 * Keeps the raw string locally so typing "6." or "0.0" isn't clobbered, and
 * emits a parsed number (or undefined when empty/invalid) via onChange.
 * `toDisplay` / `fromDisplay` let callers map between stored and shown units
 * (used for percent <-> decimal).
 */
export function NumberField({
  label,
  hint,
  value,
  onChange,
  onBlur,
  error,
  prefix,
  suffix,
  inputMode = 'decimal',
  step = 'any',
  min,
  toDisplay = (n) => n,
  fromDisplay = (n) => n,
  autoFocus,
}: {
  label: string;
  hint: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  onBlur?: () => void;
  error?: string | null;
  prefix?: string;
  suffix?: string;
  inputMode?: 'decimal' | 'numeric';
  step?: string;
  min?: number;
  toDisplay?: (n: number) => number;
  fromDisplay?: (n: number) => number;
  autoFocus?: boolean;
}) {
  const uid = useId();
  const hintId = `${uid}-hint`;
  const errId = `${uid}-err`;
  const fmt = (n: number | undefined) =>
    n === undefined || !Number.isFinite(n) ? '' : String(Number(toDisplay(n).toFixed(6)));
  const [text, setText] = useState(fmt(value));
  const lastEmitted = useRef<number | undefined>(value);

  // Resync when the parent changes the value to something we didn't emit.
  useEffect(() => {
    if (value !== lastEmitted.current) {
      lastEmitted.current = value;
      setText(fmt(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <div className="space-y-1">
      <label htmlFor={uid} className="block text-base font-medium text-slate-800">
        {label}
      </label>
      <Hint id={hintId}>{hint}</Hint>
      {/*
        Adornments render INSIDE the field border (absolutely positioned) with a
        subtle divider, and the input gets left/right padding so text never
        overlaps the symbol. This reads as a proper money/percent input rather
        than a lone character floating beside the box.
      */}
      <div
        className={`flex items-stretch overflow-hidden rounded-lg border bg-white ${
          error ? 'border-red-600' : 'border-slate-300'
        } focus-within:ring-2 focus-within:ring-sky-600 focus-within:ring-offset-2`}
      >
        {prefix && (
          <span
            aria-hidden="true"
            className="flex select-none items-center border-r border-slate-200 bg-slate-50 px-3 text-base font-medium text-slate-500"
          >
            {prefix}
          </span>
        )}
        <input
          id={uid}
          type="number"
          inputMode={inputMode}
          step={step}
          min={min}
          autoFocus={autoFocus}
          value={text}
          onChange={(e) => {
            const raw = e.target.value;
            setText(raw);
            const n = raw.trim() === '' ? NaN : Number(raw);
            const out = Number.isFinite(n) ? fromDisplay(n) : undefined;
            lastEmitted.current = out;
            onChange(out);
          }}
          onBlur={onBlur}
          aria-describedby={error ? `${hintId} ${errId}` : hintId}
          aria-invalid={error ? true : undefined}
          className="w-full border-0 bg-transparent px-3 py-2 text-base text-slate-900 focus:outline-none"
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="flex select-none items-center border-l border-slate-200 bg-slate-50 px-3 text-base font-medium text-slate-500"
          >
            {suffix}
          </span>
        )}
      </div>
      <ErrorText id={errId} error={error} />
    </div>
  );
}
