import { describe, expect, it } from 'vitest';
import type { OptionType } from '../types';
import { formatCurrency, formatImpactSummary, formatMonthYear, formatOptionName } from './formatting';

describe('formatCurrency', () => {
  it.each([
    [1234.5, '$1,234.50'],
    [0, '$0.00'],
    [69, '$69.00'],
  ])('formats %s as %s', (amount, expected) => {
    expect(formatCurrency(amount)).toBe(expected);
  });
});

describe('formatMonthYear', () => {
  it('formats a date as month and year', () => {
    expect(formatMonthYear(new Date(2028, 2, 15))).toBe('March 2028');
  });
});

describe('formatOptionName', () => {
  it.each<[OptionType, string]>([
    ['skip-a-pay', 'Skip-a-Pay'],
    ['deferral', 'Payment Deferral'],
    ['refinance', 'Refinance'],
    ['cash-out-refi', 'Cash-Out Refinance'],
    ['hardship', 'Hardship Program'],
  ])('maps %s to %s', (type, name) => {
    expect(formatOptionName(type)).toBe(name);
  });
});

describe('formatImpactSummary', () => {
  it('summarizes skip-a-pay', () => {
    const s = formatImpactSummary({
      type: 'skip-a-pay',
      additionalInterest: 69,
      fee: 25,
      newPayoffDate: new Date(2028, 2, 15),
      termExtensionMonths: 1,
    });
    expect(s).toContain(formatCurrency(69));
    expect(s).toContain('1 month');
    expect(s).not.toContain('1 months');
  });
  it('summarizes deferral with plural months', () => {
    const s = formatImpactSummary({
      type: 'deferral',
      additionalInterest: 120,
      fee: 25,
      newPayoffDate: new Date(2028, 2, 15),
      termExtensionMonths: 3,
    });
    expect(s).toContain(formatCurrency(120));
    expect(s).toContain('3 months');
  });
  it('summarizes refinance', () => {
    const s = formatImpactSummary({ type: 'refinance', estimatedNewPayment: 300, isEstimate: true });
    expect(s).toContain(formatCurrency(300));
  });
  it('summarizes cash-out refinance', () => {
    const s = formatImpactSummary({
      type: 'cash-out-refi',
      estimatedNewPayment: 400,
      availableEquity: 2500,
      ltv: 0.8,
      isEstimate: true,
    });
    expect(s).toContain(formatCurrency(2500));
    expect(s).toContain(formatCurrency(400));
  });
  it('summarizes hardship with a non-empty string', () => {
    const s = formatImpactSummary({ type: 'hardship' });
    expect(s).toContain('loan officer');
  });
});
