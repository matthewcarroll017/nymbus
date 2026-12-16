import { describe, it, expect } from 'vitest';
import {
  addMonths,
  calcCashOutRefi,
  calcDeferral,
  calcRefinanceEstimate,
  calcSkipAPay,
  hardshipImpact,
} from './financialCalculator';
import { DEFAULT_CONFIG } from '../config/eligibility.config';
import type { LoanContext } from '../types';

const baseLoan: LoanContext = {
  loanType: 'auto',
  balance: 12000,
  annualRate: 0.069,
  monthlyPayment: 350,
  remainingPayments: 36,
  originalTermMonths: 60,
  hasAutopay: false,
  vehicleValue: 20000,
};

describe('calcSkipAPay', () => {
  it('computes interest, fee, and term extension without autopay', () => {
    const r = calcSkipAPay(baseLoan, DEFAULT_CONFIG);
    expect(r.type).toBe('skip-a-pay');
    expect(r.additionalInterest).toBeCloseTo(69.0, 2);
    expect(r.fee).toBe(25);
    expect(r.termExtensionMonths).toBe(1);
    expect(r.newPayoffDate).toBeInstanceOf(Date);
  });

  it('waives the fee with autopay', () => {
    expect(calcSkipAPay({ ...baseLoan, hasAutopay: true }, DEFAULT_CONFIG).fee).toBe(0);
  });
});

describe('calcDeferral', () => {
  it('2 months without autopay', () => {
    const r = calcDeferral(baseLoan, 2, DEFAULT_CONFIG);
    expect(r.type).toBe('deferral');
    expect(r.additionalInterest).toBeCloseTo(138.0, 2);
    expect(r.fee).toBe(50);
    expect(r.termExtensionMonths).toBe(2);
  });

  it('3 months with autopay', () => {
    const r = calcDeferral({ ...baseLoan, hasAutopay: true }, 3, DEFAULT_CONFIG);
    expect(r.additionalInterest).toBeCloseTo(207.0, 2);
    expect(r.fee).toBe(0);
    expect(r.termExtensionMonths).toBe(3);
  });
});

describe('calcCashOutRefi', () => {
  it('caps accessible equity at the configured max LTV (not full equity)', () => {
    // vehicle 12000, balance 8000. Full equity would be 4000, but at 80% LTV the
    // most that can be borrowed is 9600, so cash out is 9600 - 8000 = 1600.
    const r = calcCashOutRefi({ ...baseLoan, balance: 8000, vehicleValue: 12000 }, DEFAULT_CONFIG);
    expect(r.type).toBe('cash-out-refi');
    expect(r.availableEquity).toBe(1600);
    expect(r.ltv).toBeCloseTo(0.6667, 4);
    expect(Number.isFinite(r.estimatedNewPayment)).toBe(true);
    expect(r.estimatedNewPayment).toBeGreaterThan(0);
    expect(r.isEstimate).toBe(true);
  });

  it('floors available equity at 0 when the balance already exceeds the LTV ceiling', () => {
    // vehicle 10000, balance 8500. Ceiling 0.8*10000 = 8000 < balance, so no cash out.
    const r = calcCashOutRefi({ ...baseLoan, balance: 8500, vehicleValue: 10000 }, DEFAULT_CONFIG);
    expect(r.availableEquity).toBe(0);
  });

  it('returns a safe zero-equity estimate when vehicleValue is missing', () => {
    const noVehicle = { ...baseLoan, vehicleValue: undefined };
    const r = calcCashOutRefi(noVehicle, DEFAULT_CONFIG);
    expect(r.availableEquity).toBe(0);
    expect(r.ltv).toBe(0);
    expect(Number.isFinite(r.estimatedNewPayment)).toBe(true);
    expect(Number.isNaN(r.estimatedNewPayment)).toBe(false);
  });
});

describe('calcRefinanceEstimate', () => {
  it('returns a positive finite estimated payment', () => {
    const r = calcRefinanceEstimate(baseLoan);
    expect(r.type).toBe('refinance');
    expect(Number.isFinite(r.estimatedNewPayment)).toBe(true);
    expect(r.estimatedNewPayment).toBeGreaterThan(0);
    expect(r.isEstimate).toBe(true);
  });
});

describe('hardshipImpact', () => {
  it('returns only the type with no figures', () => {
    const r = hardshipImpact();
    expect(r).toEqual({ type: 'hardship' });
    expect(Object.keys(r)).toEqual(['type']);
  });
});

describe('addMonths', () => {
  it('is deterministic at month end (Jan 31 + 1 month rolls into early March via JS setMonth)', () => {
    const start = new Date(2026, 0, 31);
    const a = addMonths(start, 1);
    const b = addMonths(start, 1);
    expect(a).toBeInstanceOf(Date);
    expect(a.getTime()).toBe(b.getTime());
    // Documented rollover: Feb 31 -> March 3 in 2026 (non-leap year)
    expect(a.getMonth()).toBe(2);
    expect(a.getDate()).toBe(3);
  });

  it('does not mutate the input date', () => {
    const start = new Date(2026, 0, 31);
    addMonths(start, 1);
    expect(start.getMonth()).toBe(0);
    expect(start.getDate()).toBe(31);
  });
});

describe('calculator guards against degenerate inputs', () => {
  it('calcRefinanceEstimate returns a finite positive payment when the rate is 0', () => {
    const zeroRate: LoanContext = { ...baseLoan, annualRate: 0 };
    const r = calcRefinanceEstimate(zeroRate);
    expect(Number.isFinite(r.estimatedNewPayment)).toBe(true);
    expect(r.estimatedNewPayment).toBeGreaterThan(0);
    // zero-rate fallback is straight-line: balance / (remainingPayments + 12)
    expect(r.estimatedNewPayment).toBeCloseTo(12000 / 48, 2);
  });

  it('calcCashOutRefi returns a finite positive payment when the rate is 0', () => {
    const zeroRate: LoanContext = { ...baseLoan, annualRate: 0 };
    const r = calcCashOutRefi(zeroRate, DEFAULT_CONFIG);
    expect(Number.isFinite(r.estimatedNewPayment)).toBe(true);
    expect(r.estimatedNewPayment).toBeGreaterThan(0);
  });

  it('never returns NaN or Infinity for normal inputs', () => {
    const refi = calcRefinanceEstimate(baseLoan);
    const cashOut = calcCashOutRefi(baseLoan, DEFAULT_CONFIG);
    for (const v of [refi.estimatedNewPayment, cashOut.estimatedNewPayment]) {
      expect(Number.isNaN(v)).toBe(false);
      expect(Number.isFinite(v)).toBe(true);
    }
  });
});
