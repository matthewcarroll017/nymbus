import type { EligibilityConfig } from '../types';

/**
 * Single source of configurable eligibility thresholds.
 * An institution can override these defaults here without touching
 * the eligibility engine or any other business logic.
 */
export const DEFAULT_CONFIG: EligibilityConfig = {
  skipAPay: {
    minLoanAgeMonths: 6,
    maxUsageLast12Months: 2,
    defaultFeeDollars: 25,
  },
  deferral: {
    minLoanAgeMonths: 6,
    maxUsageLast12Months: 2,
    minRemainingPaymentsAfterDeferral: 3,
    defaultFeeDollars: 25,
  },
  cashOutRefi: {
    maxLtvRatio: 0.8,
  },
};
