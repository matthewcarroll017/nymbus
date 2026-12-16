import type {
  EligibilityConfig,
  LoanContext,
  OptionType,
  RankedOption,
  SituationContext,
} from '../types';
import {
  calcCashOutRefi,
  calcDeferral,
  calcRefinanceEstimate,
  calcSkipAPay,
  hardshipImpact,
} from './financialCalculator';

const DEFAULT_DEFERRAL_MONTHS: 2 | 3 = 2;

const BASE_ORDER: OptionType[] = [
  'skip-a-pay',
  'deferral',
  'refinance',
  'cash-out-refi',
  'hardship',
];

// Used when the borrower has 2+ payments at risk: longer relief ranks first.
const MULTI_PAYMENT_ORDER: OptionType[] = [
  'deferral',
  'hardship',
  'skip-a-pay',
  'refinance',
  'cash-out-refi',
];

/**
 * Pure function: determines which payment-assist options a borrower is
 * eligible for and returns them ranked (rank 1 = highest priority).
 */
export function evaluateEligibility(
  loan: LoanContext,
  situation: SituationContext,
  config: EligibilityConfig,
): RankedOption[] {
  const loanAge = loan.originalTermMonths - loan.remainingPayments;
  const deferralMonths = situation.deferralMonths ?? DEFAULT_DEFERRAL_MONTHS;
  const pastDue = !situation.isCurrentOnPayments;
  const multiPayment = situation.paymentsAtRisk !== 'one';

  const skipEligible =
    !pastDue &&
    situation.skipPayUsedCount < config.skipAPay.maxUsageLast12Months &&
    loanAge >= config.skipAPay.minLoanAgeMonths &&
    loan.remainingPayments >= config.skipAPay.minRemainingPayments;

  const deferralEligible =
    !pastDue &&
    situation.skipPayUsedCount < config.deferral.maxUsageLast12Months &&
    loanAge >= config.deferral.minLoanAgeMonths &&
    loan.remainingPayments - deferralMonths >=
      config.deferral.minRemainingPaymentsAfterDeferral;

  const cashOutEligible =
    loan.loanType === 'auto' &&
    loan.vehicleValue !== undefined &&
    loan.vehicleValue > 0 &&
    loan.balance / loan.vehicleValue < config.cashOutRefi.maxLtvRatio;

  const eligible: Record<OptionType, boolean> = {
    'skip-a-pay': skipEligible,
    deferral: deferralEligible,
    refinance: true,
    'cash-out-refi': cashOutEligible,
    hardship: true,
  };

  // Past due: hardship first, then the remaining options in base order.
  let order: OptionType[];
  if (pastDue) {
    order = ['hardship', ...BASE_ORDER.filter((t) => t !== 'hardship')];
  } else if (multiPayment) {
    order = MULTI_PAYMENT_ORDER;
  } else {
    order = BASE_ORDER;
  }

  const buildImpact = (type: OptionType): RankedOption['impact'] => {
    switch (type) {
      case 'skip-a-pay':
        return calcSkipAPay(loan, config);
      case 'deferral':
        return calcDeferral(loan, deferralMonths, config);
      case 'refinance':
        return calcRefinanceEstimate(loan);
      case 'cash-out-refi':
        return calcCashOutRefi(loan, config);
      case 'hardship':
        return hardshipImpact();
    }
  };

  return order
    .filter((type) => eligible[type])
    .map((type, index) => ({
      type,
      rank: index + 1,
      impact: buildImpact(type),
      showLimitedReachCallout: type === 'skip-a-pay' && !pastDue && multiPayment,
      isFeeWaived: loan.hasAutopay,
    }));
}
