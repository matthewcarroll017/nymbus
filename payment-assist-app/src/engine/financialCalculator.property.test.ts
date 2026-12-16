// Property 1: Fee Waiver Consistency — Validates Requirements 4.1, 4.2
import { describe, it } from 'vitest';
import fc from 'fast-check';
import { calcDeferral, calcSkipAPay } from './financialCalculator';
import { DEFAULT_CONFIG } from '../config/eligibility.config';
import type { LoanContext } from '../types';

const autopayLoan: fc.Arbitrary<LoanContext> = fc.record({
  loanType: fc.constantFrom<'auto' | 'personal'>('auto', 'personal'),
  balance: fc.double({ min: 1, max: 10_000_000, noNaN: true }),
  annualRate: fc.double({ min: 0.001, max: 1, noNaN: true }),
  monthlyPayment: fc.double({ min: 1, max: 1_000_000, noNaN: true }),
  remainingPayments: fc.integer({ min: 1, max: 600 }),
  originalTermMonths: fc.integer({ min: 1, max: 600 }),
  hasAutopay: fc.constant(true),
});

describe('Property 1: Fee Waiver Consistency', () => {
  it('fee is zero for skip-a-pay and deferral whenever autopay is set', () => {
    // **Validates: Requirements 4.1, 4.2**
    fc.assert(
      fc.property(autopayLoan, fc.constantFrom<2 | 3>(2, 3), (loan, months) => {
        return (
          calcSkipAPay(loan, DEFAULT_CONFIG).fee === 0 &&
          calcDeferral(loan, months, DEFAULT_CONFIG).fee === 0
        );
      }),
      { numRuns: 100 },
    );
  });
});

// Property 2: Interest Impact is Always Positive — Validates Requirements 4.1, 4.2
const anyAutopayLoan: fc.Arbitrary<LoanContext> = fc.record({
  loanType: fc.constantFrom<'auto' | 'personal'>('auto', 'personal'),
  balance: fc.double({ min: 1, max: 10_000_000, noNaN: true }),
  annualRate: fc.double({ min: 0.001, max: 1, noNaN: true }),
  monthlyPayment: fc.double({ min: 1, max: 1_000_000, noNaN: true }),
  remainingPayments: fc.integer({ min: 1, max: 600 }),
  originalTermMonths: fc.integer({ min: 1, max: 600 }),
  hasAutopay: fc.boolean(),
});

describe('Property 2: Interest Impact is Always Positive', () => {
  it('additionalInterest > 0 for skip-a-pay and deferral when balance and rate are positive', () => {
    // **Validates: Requirements 4.1, 4.2**
    fc.assert(
      fc.property(anyAutopayLoan, fc.constantFrom<2 | 3>(2, 3), (loan, months) => {
        return (
          calcSkipAPay(loan, DEFAULT_CONFIG).additionalInterest > 0 &&
          calcDeferral(loan, months, DEFAULT_CONFIG).additionalInterest > 0
        );
      }),
      { numRuns: 100 },
    );
  });
});

// Property 3: Payoff Date Monotonicity — Validates Requirements 4.2
describe('Property 3: Payoff Date Monotonicity', () => {
  it('3-month deferral payoff date is strictly after 2-month deferral payoff date', () => {
    // **Validates: Requirements 4.2**
    fc.assert(
      fc.property(anyAutopayLoan, (loan) => {
        const two = calcDeferral(loan, 2, DEFAULT_CONFIG).newPayoffDate;
        const three = calcDeferral(loan, 3, DEFAULT_CONFIG).newPayoffDate;
        return three.getTime() > two.getTime();
      }),
      { numRuns: 100 },
    );
  });
});
