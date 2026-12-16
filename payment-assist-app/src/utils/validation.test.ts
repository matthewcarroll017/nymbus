import { describe, expect, it } from 'vitest';
import type { LoanContext } from '../types';
import {
  VALIDATION_MESSAGES,
  isLoanContextValid,
  validateAnnualRate,
  validateBalance,
  validateLoanContext,
  validateLoanField,
  validateMonthlyPayment,
  validateOriginalTermMonths,
  validateRemainingPayments,
  validateVehicleValue,
} from './validation';

describe('validateBalance', () => {
  it.each([0, -5, NaN])('rejects %s', (v) => {
    expect(validateBalance(v)).toBe(VALIDATION_MESSAGES.balance);
  });
  it.each([1, 12000, 10_000_000])('accepts %s', (v) => {
    expect(validateBalance(v)).toBeNull();
  });
  it('rejects above the maximum', () => {
    expect(validateBalance(10_000_001)).not.toBeNull();
  });
});

describe('validateAnnualRate', () => {
  it.each([-0.01, 1.5])('rejects %s', (v) => {
    expect(validateAnnualRate(v)).toBe(VALIDATION_MESSAGES.annualRate);
  });
  // 0% is a real promotional rate; the calculator handles a zero rate (straight-line).
  it.each([0, 0.001, 0.069, 1.0])('accepts %s', (v) => {
    expect(validateAnnualRate(v)).toBeNull();
  });
});

describe('validateRemainingPayments', () => {
  it.each([0, 601])('rejects %s', (v) => {
    expect(validateRemainingPayments(v)).toBe(VALIDATION_MESSAGES.remainingPayments);
  });
  it.each([1, 600])('accepts %s', (v) => {
    expect(validateRemainingPayments(v)).toBeNull();
  });
});

describe('validateMonthlyPayment', () => {
  it('rejects 0', () => {
    expect(validateMonthlyPayment(0)).toBe(VALIDATION_MESSAGES.monthlyPayment);
  });
  it('accepts a valid payment', () => {
    expect(validateMonthlyPayment(350)).toBeNull();
  });
});

describe('validateOriginalTermMonths', () => {
  it('rejects 0', () => {
    expect(validateOriginalTermMonths(0)).toBe(VALIDATION_MESSAGES.originalTermMonths);
  });
  it('accepts a valid term', () => {
    expect(validateOriginalTermMonths(60)).toBeNull();
  });
});

describe('validateVehicleValue', () => {
  it('rejects value equal to balance', () => {
    expect(validateVehicleValue(12000, 12000)).toBe(VALIDATION_MESSAGES.vehicleValue);
  });
  it('rejects value below balance', () => {
    expect(validateVehicleValue(10000, 12000)).toBe(VALIDATION_MESSAGES.vehicleValue);
  });
  it('accepts value above balance', () => {
    expect(validateVehicleValue(15000, 12000)).toBeNull();
  });
});

const validAuto: LoanContext = {
  loanType: 'auto',
  balance: 12000,
  annualRate: 0.069,
  monthlyPayment: 350,
  remainingPayments: 36,
  originalTermMonths: 60,
  hasAutopay: true,
  vehicleValue: 18000,
};

describe('validateLoanContext', () => {
  it('returns no errors for a valid auto loan', () => {
    expect(validateLoanContext(validAuto)).toEqual({});
    expect(isLoanContextValid(validAuto)).toBe(true);
  });
  it('flags balance 0', () => {
    const errors = validateLoanContext({ ...validAuto, balance: 0 });
    expect(errors.balance).toBe(VALIDATION_MESSAGES.balance);
    expect(isLoanContextValid({ ...validAuto, balance: 0 })).toBe(false);
  });
  it('does not require vehicleValue for a personal loan', () => {
    const personal = { ...validAuto, loanType: 'personal' as const, vehicleValue: undefined };
    expect(validateLoanContext(personal)).toEqual({});
  });
  it('requires vehicleValue for an auto loan', () => {
    const errors = validateLoanContext({ ...validAuto, vehicleValue: undefined });
    expect(errors.vehicleValue).toBeDefined();
  });
});

describe('validateLoanField', () => {
  it('delegates to the matching validator', () => {
    expect(validateLoanField('balance', 0)).toBe(VALIDATION_MESSAGES.balance);
    expect(validateLoanField('vehicleValue', 15000, { balance: 12000 })).toBeNull();
    expect(validateLoanField('vehicleValue', 12000, { balance: 12000 })).not.toBeNull();
  });
});

describe('validateLoanContext cross-field plausibility', () => {
  it('rejects a monthly payment larger than the balance ($100 balance, $400 payment)', () => {
    const errors = validateLoanContext({
      ...validAuto,
      balance: 100,
      monthlyPayment: 400,
      remainingPayments: 36,
    });
    expect(errors.monthlyPayment).toBe(VALIDATION_MESSAGES.paymentExceedsBalance);
    expect(isLoanContextValid({ ...validAuto, balance: 100, monthlyPayment: 400 })).toBe(false);
  });

  it('rejects a loan whose scheduled payments cannot cover the balance', () => {
    // 50 * 10 = 500 < 12000 balance
    const errors = validateLoanContext({
      ...validAuto,
      balance: 12000,
      monthlyPayment: 50,
      remainingPayments: 10,
    });
    expect(errors.monthlyPayment).toBe(VALIDATION_MESSAGES.paymentsDontCoverBalance);
  });

  it('rejects more remaining payments than the original term', () => {
    const errors = validateLoanContext({
      ...validAuto,
      remainingPayments: 72,
      originalTermMonths: 60,
    });
    expect(errors.remainingPayments).toBe(VALIDATION_MESSAGES.paymentsExceedTerm);
  });

  it('accepts a plausible loan (payments cover balance, payment < balance)', () => {
    const errors = validateLoanContext({
      ...validAuto,
      balance: 12000,
      monthlyPayment: 350,
      remainingPayments: 36,
    });
    expect(errors).toEqual({});
  });

  it('does not layer cross-field errors on top of basic single-field errors', () => {
    // balance invalid (0) — should surface the balance error, not a cross-field one
    const errors = validateLoanContext({ ...validAuto, balance: 0, monthlyPayment: 400 });
    expect(errors.balance).toBe(VALIDATION_MESSAGES.balance);
    expect(errors.monthlyPayment).toBeUndefined();
  });
});
