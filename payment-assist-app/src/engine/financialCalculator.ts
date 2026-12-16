import type { EligibilityConfig, FinancialImpact, LoanContext } from '../types';

type Impact<T extends FinancialImpact['type']> = Extract<FinancialImpact, { type: T }>;

export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export function calcPayoffDate(loan: LoanContext): Date {
  return addMonths(new Date(), loan.remainingPayments);
}

export function calcSkipAPay(
  loan: LoanContext,
  config: EligibilityConfig,
): Impact<'skip-a-pay'> {
  const monthlyRate = loan.annualRate / 12;
  return {
    type: 'skip-a-pay',
    additionalInterest: loan.balance * monthlyRate,
    fee: loan.hasAutopay ? 0 : config.skipAPay.defaultFeeDollars,
    newPayoffDate: addMonths(calcPayoffDate(loan), 1),
    termExtensionMonths: 1,
  };
}

export function calcDeferral(
  loan: LoanContext,
  months: 2 | 3,
  config: EligibilityConfig,
): Impact<'deferral'> {
  const monthlyRate = loan.annualRate / 12;
  // Balance does not decrease during deferral, so interest accrues on the full balance each month.
  return {
    type: 'deferral',
    additionalInterest: loan.balance * monthlyRate * months,
    fee: loan.hasAutopay ? 0 : config.deferral.defaultFeeDollars * months,
    newPayoffDate: addMonths(calcPayoffDate(loan), months),
    termExtensionMonths: months,
  };
}

/**
 * Monthly payment to amortize `principal` over `termMonths` at `annualRate`.
 * Guards against degenerate inputs so a FinancialImpact never carries NaN/Infinity:
 * - a zero (or non-positive) rate falls back to straight-line principal / months
 * - a non-finite or non-positive result falls back to the same straight-line value
 */
function amortizedPayment(principal: number, annualRate: number, termMonths: number): number {
  const months = termMonths > 0 ? termMonths : 1;
  const straightLine = principal / months;
  const monthlyRate = annualRate / 12;

  if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
    return straightLine;
  }

  const payment = (principal * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -months));
  return Number.isFinite(payment) && payment > 0 ? payment : straightLine;
}

export function calcRefinanceEstimate(loan: LoanContext): Impact<'refinance'> {
  const newTermMonths = loan.remainingPayments + 12;
  return {
    type: 'refinance',
    estimatedNewPayment: amortizedPayment(loan.balance, loan.annualRate, newTermMonths),
    isEstimate: true,
  };
}

export function calcCashOutRefi(
  loan: LoanContext,
  config: EligibilityConfig,
): Impact<'cash-out-refi'> {
  // Guard: this should only be called for an eligible auto loan (which always has
  // a vehicle value), but never trust that upstream. A missing/invalid value
  // yields a safe zero-equity estimate rather than NaN figures.
  const vehicleValue = loan.vehicleValue;
  if (vehicleValue === undefined || !Number.isFinite(vehicleValue) || vehicleValue <= 0) {
    return {
      type: 'cash-out-refi',
      estimatedNewPayment: amortizedPayment(loan.balance, loan.annualRate, loan.remainingPayments + 12),
      availableEquity: 0,
      ltv: 0,
      isEstimate: true,
    };
  }

  const ltv = loan.balance / vehicleValue;
  // Cash out only up to the lender's max LTV, not the full equity. A borrower can
  // borrow at most (maxLtv * vehicleValue); the cash they receive is that ceiling
  // minus what they still owe, floored at 0.
  const maxLoanAmount = vehicleValue * config.cashOutRefi.maxLtvRatio;
  const availableEquity = Math.max(0, maxLoanAmount - loan.balance);
  const newLoanAmount = loan.balance + availableEquity;
  const newTermMonths = loan.remainingPayments + 12;
  return {
    type: 'cash-out-refi',
    estimatedNewPayment: amortizedPayment(newLoanAmount, loan.annualRate, newTermMonths),
    availableEquity,
    ltv,
    isEstimate: true,
  };
}

export function hardshipImpact(): Impact<'hardship'> {
  return { type: 'hardship' };
}
