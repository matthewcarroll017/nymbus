export interface LoanContext {
  loanType: 'auto' | 'personal';
  balance: number; // outstanding principal, USD
  annualRate: number; // e.g. 0.069 for 6.9%
  monthlyPayment: number; // current payment amount, USD
  remainingPayments: number;
  originalTermMonths: number;
  hasAutopay: boolean;
  vehicleValue?: number; // auto loans only, USD
}

export interface SituationContext {
  isCurrentOnPayments: boolean;
  skipPayUsedCount: number; // in past 12 months
  paymentsAtRisk: 'one' | 'two-to-three' | 'four-or-more';
  hasOtherLoans: boolean;
  deferralMonths?: 2 | 3; // collected via progressive disclosure when deferral is selected
}

export type OptionType =
  | 'skip-a-pay'
  | 'deferral'
  | 'refinance'
  | 'cash-out-refi'
  | 'hardship';

export type FinancialImpact =
  | {
      type: 'skip-a-pay';
      additionalInterest: number;
      fee: number;
      newPayoffDate: Date;
      termExtensionMonths: 1;
    }
  | {
      type: 'deferral';
      additionalInterest: number;
      fee: number;
      newPayoffDate: Date;
      termExtensionMonths: 2 | 3;
    }
  | { type: 'refinance'; estimatedNewPayment: number; isEstimate: true }
  | {
      type: 'cash-out-refi';
      estimatedNewPayment: number;
      availableEquity: number;
      ltv: number;
      isEstimate: true;
    }
  | { type: 'hardship' };

export interface RankedOption {
  type: OptionType;
  rank: number;
  impact: FinancialImpact;
  showLimitedReachCallout: boolean;
  isFeeWaived: boolean;
}

export interface NarrativeResult {
  narratives: Partial<Record<OptionType, string>>;
  status: 'success' | 'error';
}

export interface SubmittedRequest {
  id: string; // UUID, generated at submission time
  submittedAt: string; // ISO 8601 timestamp
  selectedOption: OptionType;
  loanType: 'auto' | 'personal';
  borrowerName: string;
  contactMethod: 'phone' | 'email';
  contactDetails: string;
  status: 'Pending'; // Always 'Pending' in v1
}

export interface EligibilityConfig {
  skipAPay: {
    minLoanAgeMonths: number;
    maxUsageLast12Months: number;
    minRemainingPayments: number;
    defaultFeeDollars: number;
  };
  deferral: {
    minLoanAgeMonths: number;
    maxUsageLast12Months: number;
    minRemainingPaymentsAfterDeferral: number;
    defaultFeeDollars: number;
  };
  cashOutRefi: {
    maxLtvRatio: number;
  };
}

export interface AppState {
  loan: LoanContext | null;
  situation: SituationContext | null;
  eligibleOptions: RankedOption[] | null;
  groqNarrative: NarrativeResult | null;
  groqStatus: 'idle' | 'loading' | 'success' | 'error';
  selectedOption: OptionType | null;
  submittedRequests: SubmittedRequest[];
}

export type AppAction =
  | { type: 'SET_LOAN_CONTEXT'; payload: LoanContext }
  | { type: 'SET_SITUATION_CONTEXT'; payload: SituationContext }
  | { type: 'SET_DEFERRAL_MONTHS'; payload: 2 | 3 }
  | { type: 'SET_ELIGIBLE_OPTIONS'; payload: RankedOption[] }
  | { type: 'SET_GROQ_NARRATIVE'; payload: NarrativeResult }
  | { type: 'SET_GROQ_STATUS'; payload: 'idle' | 'loading' | 'success' | 'error' }
  | { type: 'SET_SELECTED_OPTION'; payload: OptionType }
  | { type: 'ADD_SUBMITTED_REQUEST'; payload: SubmittedRequest }
  | { type: 'RESET' };
