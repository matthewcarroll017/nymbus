import { Link } from 'react-router-dom';
import type { OptionType, RankedOption } from '../../types';
import { formatOptionName, optionDescription } from '../../utils/formatting';
import ImpactBadge from './ImpactBadge';
import NarrativeBlock from './NarrativeBlock';

interface OptionCardProps {
  option: RankedOption;
  narrative?: string;
  narrativeStatus: 'idle' | 'loading' | 'success' | 'error';
  onSelect?: (type: OptionType) => void;
  href?: string;
}

const ctaClasses =
  'inline-flex w-full items-center justify-center rounded-lg bg-sky-700 px-4 text-center py-2 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 sm:w-auto';

export default function OptionCard({
  option,
  narrative,
  narrativeStatus,
  onSelect,
  href,
}: OptionCardProps) {
  const name = formatOptionName(option.type);
  const isTop = option.rank === 1;
  const headingId = `option-${option.type}-heading`;
  const target = href ?? `/results/${option.type}`;

  return (
    <article
      aria-labelledby={headingId}
      className={`rounded-2xl border bg-white p-4 sm:p-6 shadow-sm ${
        isTop ? 'border-sky-400 ring-1 ring-sky-200' : 'border-slate-200'
      }`}
      data-testid={`option-card-${option.type}`}
    >
      <div className="flex items-start justify-between gap-3">
        <h3 id={headingId} className="min-w-0 break-words text-lg font-semibold text-slate-900">
          {name}
        </h3>
        {isTop && (
          <span className="shrink-0 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-medium text-sky-800">
            Recommended
          </span>
        )}
      </div>

      {option.showLimitedReachCallout && (
        <p
          role="note"
          className="mt-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 9v4" />
            <path d="M12 17h.01" />
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
          </svg>
          <span>
            Heads-up: this covers one payment. If you expect to need help with more than one, an
            option below may fit better.
          </span>
        </p>
      )}

      <div className="mt-4">
        <ImpactBadge impact={option.impact} isFeeWaived={option.isFeeWaived} />
      </div>

      <div className="mt-4">
        <NarrativeBlock
          narrative={narrative}
          fallback={optionDescription(option.type)}
          status={narrativeStatus}
        />
      </div>

      <div className="mt-5">
        {onSelect ? (
          <button type="button" className={ctaClasses} onClick={() => onSelect(option.type)}>
            Choose {name}
          </button>
        ) : (
          <Link to={target} className={ctaClasses}>
            Learn more about {name}
          </Link>
        )}
      </div>
    </article>
  );
}
