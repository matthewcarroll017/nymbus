import type { ReactNode } from 'react';
import type { FinancialImpact } from '../../types';
import { formatCurrency, formatMonthYear } from '../../utils/formatting';

interface ImpactBadgeProps {
  impact: FinancialImpact;
  isFeeWaived: boolean;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
      <dt className="text-sm text-slate-600">{label}</dt>
      <dd className="break-words text-sm font-medium text-slate-900 sm:text-right">{children}</dd>
    </div>
  );
}

function EstimateLabel({ children }: { children: ReactNode }) {
  return (
    <p className="mt-2 inline-block rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      {children}
    </p>
  );
}

export default function ImpactBadge({ impact, isFeeWaived }: ImpactBadgeProps) {
  const box = 'rounded-lg bg-slate-50 px-4 py-3';

  switch (impact.type) {
    case 'skip-a-pay':
    case 'deferral': {
      const months = impact.termExtensionMonths;
      return (
        <div className={box} data-testid="impact-badge">
          <dl className="divide-y divide-slate-200">
            <Row label="Additional interest">{formatCurrency(impact.additionalInterest)}</Row>
            <Row label="Fee">
              {isFeeWaived ? (
                <span className="text-emerald-700">Fee waived</span>
              ) : (
                formatCurrency(impact.fee)
              )}
            </Row>
            <Row label="New payoff date">Payoff moves to {formatMonthYear(impact.newPayoffDate)}</Row>
            <Row label="Loan term">
              Extends your loan by {months} {months === 1 ? 'month' : 'months'}
            </Row>
          </dl>
          {isFeeWaived && (
            <p className="mt-2 text-xs text-slate-600">
              Whether the fee is waived can also depend on other factors. A representative can
              confirm this with you.
            </p>
          )}
        </div>
      );
    }
    case 'refinance':
      return (
        <div className={box} data-testid="impact-badge">
          <dl>
            <Row label="Estimated new payment">
              {formatCurrency(impact.estimatedNewPayment)}/month
            </Row>
          </dl>
          <EstimateLabel>Estimate — pending credit review</EstimateLabel>
        </div>
      );
    case 'cash-out-refi':
      return (
        <div className={box} data-testid="impact-badge">
          <dl className="divide-y divide-slate-200">
            <Row label="Estimated cash you could access (equity)">{formatCurrency(impact.availableEquity)}</Row>
            <Row label="Estimated new monthly payment">
              {formatCurrency(impact.estimatedNewPayment)}/month
            </Row>
          </dl>
          <EstimateLabel>Estimate — pending underwriting</EstimateLabel>
        </div>
      );
    case 'hardship':
      return (
        <div className={box} data-testid="impact-badge">
          <p className="text-sm text-slate-700">
            A loan officer will talk with you about your situation and work with you on the
            support that fits best.
          </p>
        </div>
      );
  }
}
