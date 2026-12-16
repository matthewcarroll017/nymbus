import type { LoanContext } from '../types';

export const VALIDATION_LIMITS = {
  balance: { min: 1, max: 10_000_000 },
  annualRate: { min: 0, max: 1.0 }, // 0% promo loans are valid; calculator handles zero-rate
  monthlyPayment: { min: 1, max: 100_000 },
  remainingPayments: { min: 1, max: 600 },
  originalTermMonths: { min: 1, max: 600 },
  vehicleValueMax: 10_000_000,
} as const;

export const VALIDATION_MESSAGES = {
  balance: 'Please enter a valid loan balance greater than $0',
  annualRate: 'Please enter a valid interest rate between 0% and 100%',
  monthlyPayment: 'Please enter a valid monthly payment amount',
  remainingPayments: 'Please enter a number of remaining payments between 1 and 600',
  originalTermMonths: 'Please enter a valid loan term',
  vehicleValue:
    'Your vehicle\u2019s value needs to be higher than your loan balance for us to check refinancing options. Please double-check the amount.',
  // Cross-field messages
  paymentExceedsBalance:
    'Your monthly payment can\u2019t be more than your remaining balance. Please double-check these amounts.',
  paymentsDontCoverBalance:
    'These numbers don\u2019t quite add up \u2014 your remaining payments won\u2019t cover your balance. Please double-check them.',
  paymentsExceedTerm:
    'You can\u2019t have more payments left than the loan\u2019s original length. Please double-check these two numbers.',
} as const;

function inRange(value: number, min: number, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function validateBalance(value: number): string | null {
  const { min, max } = VALIDATION_LIMITS.balance;
  return inRange(value, min, max) ? null : VALIDATION_MESSAGES.balance;
}

export function validateAnnualRate(value: number): string | null {
  const { min, max } = VALIDATION_LIMITS.annualRate;
  return inRange(value, min, max) ? null : VALIDATION_MESSAGES.annualRate;
}

export function validateMonthlyPayment(value: number): string | null {
  const { min, max } = VALIDATION_LIMITS.monthlyPayment;
  return inRange(value, min, max) ? null : VALIDATION_MESSAGES.monthlyPayment;
}

export function validateRemainingPayments(value: number): string | null {
  const { min, max } = VALIDATION_LIMITS.remainingPayments;
  return inRange(value, min, max) ? null : VALIDATION_MESSAGES.remainingPayments;
}

export function validateOriginalTermMonths(value: number): string | null {
  const { min, max } = VALIDATION_LIMITS.originalTermMonths;
  return inRange(value, min, max) ? null : VALIDATION_MESSAGES.originalTermMonths;
}

/**
 * Vehicle value must be at least balance + $1 (so LTV < 1.0) and at most $10M.
 * If balance is missing or NaN, only the maximum and a minimum of $1 apply.
 */
export function validateVehicleValue(value: number, balance: number): string | null {
  const floor = Number.isFinite(balance) ? balance + 1 : 1;
  return inRange(value, floor, VALIDATION_LIMITS.vehicleValueMax)
    ? null
    : VALIDATION_MESSAGES.vehicleValue;
}

/** Validate a single LoanContext numeric field. `loan` supplies the balance for vehicleValue. */
export function validateLoanField(
  field: 'balance' | 'annualRate' | 'monthlyPayment' | 'remainingPayments' | 'originalTermMonths' | 'vehicleValue',
  value: number,
  loan?: Partial<LoanContext>,
): string | null {
  switch (field) {
    case 'balance':
      return validateBalance(value);
    case 'annualRate':
      return validateAnnualRate(value);
    case 'monthlyPayment':
      return validateMonthlyPayment(value);
    case 'remainingPayments':
      return validateRemainingPayments(value);
    case 'originalTermMonths':
      return validateOriginalTermMonths(value);
    case 'vehicleValue':
      return validateVehicleValue(value, loan?.balance ?? NaN);
  }
}

export type LoanValidationErrors = Partial<
  Record<
    'balance' | 'annualRate' | 'monthlyPayment' | 'remainingPayments' | 'originalTermMonths' | 'vehicleValue',
    string
  >
>;

/** Validate each loan field on its own. vehicleValue is checked only for auto loans. */
function validateLoanContextSingleFields(loan: Partial<LoanContext>): LoanValidationErrors {
  const errors: LoanValidationErrors = {};
  const num = (v: number | undefined): number => (v === undefined ? NaN : v);

  const checks: Array<[keyof LoanValidationErrors, string | null]> = [
    ['balance', validateBalance(num(loan.balance))],
    ['annualRate', validateAnnualRate(num(loan.annualRate))],
    ['monthlyPayment', validateMonthlyPayment(num(loan.monthlyPayment))],
    ['remainingPayments', validateRemainingPayments(num(loan.remainingPayments))],
    ['originalTermMonths', validateOriginalTermMonths(num(loan.originalTermMonths))],
  ];
  if (loan.loanType === 'auto') {
    checks.push(['vehicleValue', validateVehicleValue(num(loan.vehicleValue), num(loan.balance))]);
  }
  for (const [field, err] of checks) {
    if (err) errors[field] = err;
  }
  return errors;
}

/**
 * Cross-field plausibility checks for a loan. These only run once the individual
 * fields are each valid (so we don't stack confusing errors on garbage input).
 * Both cross-field errors attach to the `monthlyPayment` field, since that's the
 * value most borrowers can re-check against their statement.
 */
export function validateLoanContextCrossField(loan: Partial<LoanContext>): LoanValidationErrors {
  const errors: LoanValidationErrors = {};
  const { balance, monthlyPayment, remainingPayments, originalTermMonths } = loan;

  const fin = (n: unknown): n is number => Number.isFinite(n as number);
  const haveBalPay = fin(balance) && fin(monthlyPayment);
  const haveBalPayRem = haveBalPay && fin(remainingPayments);

  // 1. Remaining payments can't exceed the original loan term — impossible loan.
  if (fin(remainingPayments) && fin(originalTermMonths) && remainingPayments > originalTermMonths) {
    errors.remainingPayments = VALIDATION_MESSAGES.paymentsExceedTerm;
  }

  // 2. A monthly payment larger than the entire remaining balance is implausible.
  if (haveBalPay && (monthlyPayment as number) > (balance as number)) {
    errors.monthlyPayment = VALIDATION_MESSAGES.paymentExceedsBalance;
    return errors; // most fundamental payment problem; don't also show rule 3
  }

  // 3. Total scheduled payments must at least cover the principal.
  if (haveBalPayRem && (monthlyPayment as number) * (remainingPayments as number) < (balance as number)) {
    errors.monthlyPayment = VALIDATION_MESSAGES.paymentsDontCoverBalance;
  }

  return errors;
}

/** Validate a whole loan including cross-field plausibility. Empty object means valid. */
export function validateLoanContext(loan: Partial<LoanContext>): LoanValidationErrors {
  const errors = validateLoanContextSingleFields(loan);
  // Only layer cross-field checks on top when the individual fields are clean,
  // so the borrower fixes basic problems before seeing plausibility messages.
  if (Object.keys(errors).length === 0) {
    Object.assign(errors, validateLoanContextCrossField(loan));
  }
  return errors;
}

export function isLoanContextValid(loan: Partial<LoanContext>): boolean {
  return Object.keys(validateLoanContext(loan)).length === 0;
}
