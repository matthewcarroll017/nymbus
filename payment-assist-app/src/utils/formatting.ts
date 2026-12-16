import type { FinancialImpact, OptionType } from '../types';

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
});

const monthYearFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
});

/** Formats a number as USD, e.g. 1234.5 => "$1,234.50". */
export function formatCurrency(amount: number): string {
  return currencyFormatter.format(amount);
}

/** Formats a date as month and year, e.g. "March 2028". */
export function formatMonthYear(date: Date): string {
  return monthYearFormatter.format(date);
}

const OPTION_NAMES: Record<OptionType, string> = {
  'skip-a-pay': 'Skip-a-Pay',
  deferral: 'Payment Deferral',
  refinance: 'Refinance',
  'cash-out-refi': 'Cash-Out Refinance',
  hardship: 'Hardship Program',
};

/**
 * A short, plain-language fallback description for each option. Used when the
 * LLM narrative is unavailable for an option (API error, or the model omitted a
 * section) so every option card always shows a helpful summary. Second person,
 * non-judgmental, matching the content standard.
 */
const OPTION_DESCRIPTIONS: Record<OptionType, string> = {
  'skip-a-pay':
    'Skip-a-Pay lets you pause one upcoming payment and move it to the end of your loan, giving you a short break while keeping your account in good standing.',
  deferral:
    'A Payment Deferral pauses a few months of payments and moves them to the end of your loan, which can give you more breathing room during a longer rough patch.',
  refinance:
    'Refinancing replaces your current loan with a new one, often with a longer term, to lower your monthly payment. It involves a new application and credit review.',
  'cash-out-refi':
    'A Cash-Out Refinance replaces your auto loan with a larger one and returns the difference to you in cash, using the equity you have built in your vehicle. It involves a new application and underwriting.',
  hardship:
    'Our Hardship Program is a one-on-one review with a loan officer who can tailor relief to your situation, such as reduced payments or modified terms.',
};

/** Returns a plain-language fallback description for an option type. */
export function optionDescription(type: OptionType): string {
  return OPTION_DESCRIPTIONS[type];
}

/** Returns the human-readable display name for an option type. */
export function formatOptionName(type: OptionType): string {
  return OPTION_NAMES[type];
}

function pluralMonths(n: number): string {
  return `${n} ${n === 1 ? 'month' : 'months'}`;
}

/** Returns a short one-line plain-language summary of a financial impact. */
export function formatImpactSummary(impact: FinancialImpact): string {
  switch (impact.type) {
    case 'skip-a-pay':
    case 'deferral':
      return `Adds about ${formatCurrency(impact.additionalInterest)} in interest, extends payoff by ${pluralMonths(impact.termExtensionMonths)}`;
    case 'refinance':
      return `Estimated new payment of ${formatCurrency(impact.estimatedNewPayment)}/month`;
    case 'cash-out-refi':
      return `Estimated ${formatCurrency(impact.availableEquity)} equity available, new payment ~${formatCurrency(impact.estimatedNewPayment)}/month`;
    case 'hardship':
      return 'Reviewed individually by a loan officer';
  }
}
