import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../config/eligibility.config';
import type { LoanContext, OptionType, RankedOption, SituationContext } from '../types';
import { evaluateEligibility } from './eligibilityEngine';

const makeLoan = (o: Partial<LoanContext> = {}): LoanContext => ({
  loanType: 'personal',
  balance: 10000,
  annualRate: 0.07,
  monthlyPayment: 300,
  remainingPayments: 36,
  originalTermMonths: 48, // loanAge 12
  hasAutopay: false,
  ...o,
});

const makeSituation = (o: Partial<SituationContext> = {}): SituationContext => ({
  isCurrentOnPayments: true,
  skipPayUsedCount: 0,
  paymentsAtRisk: 'one',
  hasOtherLoans: false,
  ...o,
});

const run = (l: Partial<LoanContext> = {}, s: Partial<SituationContext> = {}): RankedOption[] =>
  evaluateEligibility(makeLoan(l), makeSituation(s), DEFAULT_CONFIG);

const byType = (opts: RankedOption[], t: OptionType) => opts.find((o) => o.type === t);

describe('eligibility boundaries', () => {
  it('skip-a-pay usage: 1 eligible, 2 ineligible', () => {
    expect(byType(run({}, { skipPayUsedCount: 1 }), 'skip-a-pay')).toBeDefined();
    expect(byType(run({}, { skipPayUsedCount: 2 }), 'skip-a-pay')).toBeUndefined();
  });

  it('deferral remaining payments after deferral: 3 eligible, 2 ineligible', () => {
    const s = { deferralMonths: 2 as const };
    expect(byType(run({ originalTermMonths: 60, remainingPayments: 5 }, s), 'deferral')).toBeDefined();
    expect(byType(run({ originalTermMonths: 60, remainingPayments: 4 }, s), 'deferral')).toBeUndefined();
  });

  it('skip-a-pay remaining payments floor: 2 eligible, 1 ineligible', () => {
    // originalTermMonths 60 keeps loanAge >= 6 so only remainingPayments is under test.
    expect(
      byType(run({ originalTermMonths: 60, remainingPayments: 2 }), 'skip-a-pay'),
    ).toBeDefined();
    expect(
      byType(run({ originalTermMonths: 60, remainingPayments: 1 }), 'skip-a-pay'),
    ).toBeUndefined();
  });

  it('cash-out refi LTV: 0.7999 eligible, 0.80 ineligible', () => {
    const auto = { loanType: 'auto' as const, vehicleValue: 10000 };
    expect(byType(run({ ...auto, balance: 7999 }), 'cash-out-refi')).toBeDefined();
    expect(byType(run({ ...auto, balance: 8000 }), 'cash-out-refi')).toBeUndefined();
  });

  it('loan age: 6 months eligible, 5 months ineligible for skip and deferral', () => {
    const at6 = run({ originalTermMonths: 46, remainingPayments: 40 });
    expect(byType(at6, 'skip-a-pay')).toBeDefined();
    expect(byType(at6, 'deferral')).toBeDefined();
    const at5 = run({ originalTermMonths: 45, remainingPayments: 40 });
    expect(byType(at5, 'skip-a-pay')).toBeUndefined();
    expect(byType(at5, 'deferral')).toBeUndefined();
  });
});

describe('ranking', () => {
  it('multi-payment: deferral 1, hardship 2, skip-a-pay 3 with callout', () => {
    const r = run({ loanType: 'auto', vehicleValue: 20000 }, { paymentsAtRisk: 'four-or-more' });
    expect(byType(r, 'deferral')?.rank).toBe(1);
    expect(byType(r, 'hardship')?.rank).toBe(2);
    expect(byType(r, 'skip-a-pay')?.rank).toBe(3);
    expect(byType(r, 'skip-a-pay')?.showLimitedReachCallout).toBe(true);
  });

  it('past due: no skip/deferral, hardship first, cash-out present', () => {
    const r = run(
      { loanType: 'auto', vehicleValue: 20000 },
      { isCurrentOnPayments: false, paymentsAtRisk: 'four-or-more' },
    );
    expect(byType(r, 'skip-a-pay')).toBeUndefined();
    expect(byType(r, 'deferral')).toBeUndefined();
    expect(byType(r, 'hardship')?.rank).toBe(1);
    expect(byType(r, 'refinance')).toBeDefined();
    expect(byType(r, 'cash-out-refi')).toBeDefined();
  });

  it('hardship always present even when everything else is ineligible', () => {
    const r = run(
      { loanType: 'auto', vehicleValue: 10000, balance: 9000, originalTermMonths: 45, remainingPayments: 40 },
      { skipPayUsedCount: 2 },
    );
    expect(byType(r, 'skip-a-pay')).toBeUndefined();
    expect(byType(r, 'deferral')).toBeUndefined();
    expect(byType(r, 'cash-out-refi')).toBeUndefined();
    expect(byType(r, 'hardship')).toBeDefined();
  });

  it('single payment: skip-a-pay 1, deferral 2, no callout', () => {
    const r = run({ loanType: 'auto', vehicleValue: 20000 }, { paymentsAtRisk: 'one' });
    expect(byType(r, 'skip-a-pay')?.rank).toBe(1);
    expect(byType(r, 'deferral')?.rank).toBe(2);
    expect(byType(r, 'skip-a-pay')?.showLimitedReachCallout).toBe(false);
  });
});
