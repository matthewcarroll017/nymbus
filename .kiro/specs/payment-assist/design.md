# Design Document

## Overview

Payment Assist is a client-side React application. All business logic — eligibility evaluation, financial impact calculation, recommendation ranking — runs in the browser. The only external call is to the Groq API for narrative generation. There is no backend server.

This architecture keeps the build simple and fast, eliminates backend infrastructure, and makes the demo fully portable (runs locally with `npm run dev`, deployable as a static site). The integration points that would exist in a production deployment — core banking API for loan data pre-population and transaction submission — are explicitly stubbed and documented so the architecture can support them without redesign.

### Key Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Framework | React 18 + Vite | Fast scaffold, widely understood, mature ecosystem |
| Styling | Tailwind CSS | No custom CSS overhead; utility-first enables polish within time constraint |
| State management | React Context + useReducer | No external library needed; application state is a single session-scoped object |
| LLM API | Groq (Llama 3.1 8B) | Free tier, no billing setup, fastest inference latency of free options |
| Persistence | localStorage JSON | Simple, no backend, survives page reload, sufficient for demo |
| Routing | React Router v6 | Enables distinct URLs per screen; supports browser back/forward |
| No backend | Client-side only | Eliminates infrastructure complexity; all calculations are pure functions |

---

## Architecture

```mermaid
flowchart TD
    A[Borrower] --> B[React App]
    B --> C[Questionnaire Flow]
    C --> D[Application State\nReact Context]
    D --> E[Eligibility Engine\npure JS module]
    D --> F[Financial Calculator\npure JS module]
    E --> G[Ranked Options]
    F --> G
    G --> H[Groq API\nnarrative generation]
    H --> I[Results Screen]
    I --> J[Request Submission]
    J --> K[localStorage\nPending Requests]

    style E fill:#e8f4fd
    style F fill:#e8f4fd
    style H fill:#fff3cd
    style K fill:#d4edda
```

The Eligibility Engine and Financial Calculator are pure functions with no side effects. They take the application state as input and return structured data. This makes them independently testable and easy to reason about.

The Groq API is called once, after the eligibility and calculation results are ready. Its output is narrative text only — it does not influence eligibility or calculations.

---

## Application State

All borrower input and derived results are held in a single state object managed by React Context. This state is initialized empty and populated progressively as the borrower moves through the questionnaire.

```typescript
interface LoanContext {
  loanType: 'auto' | 'personal';
  balance: number;           // outstanding principal, USD
  annualRate: number;        // e.g. 0.069 for 6.9%
  monthlyPayment: number;    // current payment amount, USD
  remainingPayments: number;
  originalTermMonths: number;
  hasAutopay: boolean;
  vehicleValue?: number;     // auto loans only, USD
}

interface SituationContext {
  isCurrentOnPayments: boolean;
  skipPayUsedCount: number;  // in past 12 months
  paymentsAtRisk: 'one' | 'two-to-three' | 'four-or-more';
  hasOtherLoans: boolean;
}

interface AppState {
  loan: LoanContext | null;
  situation: SituationContext | null;
  eligibleOptions: RankedOption[] | null;
  groqNarrative: NarrativeResult | null;
  groqStatus: 'idle' | 'loading' | 'success' | 'error';
  selectedOption: OptionType | null;
  submittedRequests: SubmittedRequest[];
}
```

**_Validates: Requirements 1, 2_**

---

## Component Architecture

```
src/
├── main.tsx                    # App entry point
├── App.tsx                     # Router setup, AppProvider wrapper
├── context/
│   └── AppContext.tsx          # AppState, AppDispatch, useAppState hook
├── config/
│   └── eligibility.config.ts  # Configurable thresholds (Req 3.8)
├── engine/
│   ├── eligibilityEngine.ts   # Deterministic eligibility + ranking
│   ├── financialCalculator.ts # Amortization and impact calculations
│   └── groqClient.ts          # Groq API integration
├── pages/
│   ├── WelcomePage.tsx
│   ├── QuestionnairePage.tsx  # Orchestrates all questionnaire steps
│   ├── ResultsPage.tsx        # Ranked options + narratives
│   ├── OptionDetailPage.tsx   # Single option detail + progressive disclosure
│   ├── SubmitPage.tsx         # Contact form
│   ├── ConfirmationPage.tsx   # Post-submission confirmation
│   └── PendingRequestsPage.tsx
├── components/
│   ├── questionnaire/
│   │   ├── StepLoanType.tsx
│   │   ├── StepLoanDetails.tsx
│   │   ├── StepVehicleValue.tsx   # auto only
│   │   ├── StepPaymentStanding.tsx
│   │   ├── StepSkipPayUsage.tsx
│   │   ├── StepPaymentsAtRisk.tsx
│   │   └── StepOtherLoans.tsx
│   ├── results/
│   │   ├── OptionCard.tsx
│   │   ├── ImpactBadge.tsx
│   │   └── NarrativeBlock.tsx
│   ├── shared/
│   │   ├── ProgressBar.tsx
│   │   ├── BackButton.tsx
│   │   ├── RestartButton.tsx
│   │   └── LoadingSpinner.tsx
│   └── layout/
│       ├── AppShell.tsx
│       └── NavBar.tsx
└── utils/
    ├── formatting.ts          # Currency, date formatting (Req 4.6)
    └── localStorage.ts        # Read/write pending requests
```

**_Validates: Requirements 1, 2, 6, 7, 8, 10_**

---

## Questionnaire Flow

The questionnaire is a linear sequence of single-question screens. Each step is a separate component rendered by `QuestionnairePage`. State updates are dispatched to AppContext on each step completion.

```mermaid
flowchart TD
    A[Welcome] --> B[Loan Type]
    B --> C[Loan Details\nbalance, rate, payment,\nterm, autopay]
    C -->|auto| D[Vehicle Value]
    C -->|personal| E[Payment Standing]
    D --> E
    E -->|past due| F[Results\nHardship only]
    E -->|current| G[Skip-Pay Usage Count]
    G --> H[Payments at Risk]
    H --> I[Other Loans]
    I --> J[Run Eligibility Engine]
    J --> K[Results Screen]
```

Steps are configured as an ordered array. The `QuestionnairePage` component iterates through them, skipping steps that are not applicable given the current state (e.g., vehicle value step is skipped for personal loans). This keeps branching logic out of individual step components.

**_Validates: Requirements 1, 2, 10.1_**

---

## Eligibility Engine

**Location:** `src/engine/eligibilityEngine.ts`

The engine is a pure function: `evaluateEligibility(loan: LoanContext, situation: SituationContext, config: EligibilityConfig): RankedOption[]`

It evaluates each option in order, checks all applicable rules, and returns a ranked array of eligible options. Options that fail any rule are excluded from the output entirely.

### Eligibility Rules

```typescript
// src/config/eligibility.config.ts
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
    maxLtvRatio: 0.80,
  },
};
```

### Ranking Logic

Base rank order (lowest index = highest priority):
1. Skip-a-Pay
2. Payment Deferral
3. Refinance
4. Cash-Out Refinance (auto only)
5. Hardship Program (always included)

**Multi-payment adjustment (Req 3.6):** When `paymentsAtRisk` is `'two-to-three'` or `'four-or-more'`, Payment Deferral moves to rank 1, Hardship Program moves to rank 2, and Skip-a-Pay moves to rank 3 with a `showLimitedReachCallout: true` flag.

**Past-due override (Req 2.2):** When `isCurrentOnPayments` is `false`, Skip-a-Pay and Payment Deferral are excluded entirely. Only Refinance, Cash-Out Refinance, and Hardship Program are evaluated.

```typescript
interface RankedOption {
  type: 'skip-a-pay' | 'deferral' | 'refinance' | 'cash-out-refi' | 'hardship';
  rank: number;
  impact: FinancialImpact;
  showLimitedReachCallout: boolean;
  isFeeWaived: boolean;
}
```

**_Validates: Requirements 2.2, 3.1–3.8_**

---

## Financial Calculator

**Location:** `src/engine/financialCalculator.ts`

Pure functions, one per option type. All take `LoanContext` as input and return a `FinancialImpact` object.

### Skip-a-Pay Impact

```typescript
function calcSkipAPay(loan: LoanContext, config: EligibilityConfig): FinancialImpact {
  const monthlyInterest = loan.balance * (loan.annualRate / 12);
  const fee = loan.hasAutopay ? 0 : config.skipAPay.defaultFeeDollars;
  const newPayoffDate = addMonths(calcPayoffDate(loan), 1);
  return {
    additionalInterest: monthlyInterest,
    fee,
    newPayoffDate,
    termExtensionMonths: 1,
  };
}
```

### Payment Deferral Impact

```typescript
function calcDeferral(loan: LoanContext, months: 2 | 3, config: EligibilityConfig): FinancialImpact {
  // Interest accrues on the full balance each deferred month
  const monthlyRate = loan.annualRate / 12;
  let additionalInterest = 0;
  let runningBalance = loan.balance;
  for (let i = 0; i < months; i++) {
    additionalInterest += runningBalance * monthlyRate;
    // Balance does not decrease during deferral (no principal paid)
  }
  const fee = loan.hasAutopay ? 0 : config.deferral.defaultFeeDollars * months;
  const newPayoffDate = addMonths(calcPayoffDate(loan), months);
  return { additionalInterest, fee, newPayoffDate, termExtensionMonths: months };
}
```

### Refinance Estimate

```typescript
function calcRefinanceEstimate(loan: LoanContext): FinancialImpact {
  // Estimate only: same rate, term extended by 12 months
  const newTermMonths = loan.remainingPayments + 12;
  const monthlyRate = loan.annualRate / 12;
  const newPayment = (loan.balance * monthlyRate) /
    (1 - Math.pow(1 + monthlyRate, -newTermMonths));
  return { estimatedNewPayment: newPayment, isEstimate: true };
}
```

### Cash-Out Refinance Estimate

```typescript
function calcCashOutRefi(loan: LoanContext): FinancialImpact {
  const availableEquity = loan.vehicleValue! - loan.balance;
  const ltv = loan.balance / loan.vehicleValue!;
  // Estimated new payment on current balance + available equity at same rate + 12 months
  const newTermMonths = loan.remainingPayments + 12;
  const monthlyRate = loan.annualRate / 12;
  const newPayment = (loan.balance * monthlyRate) /
    (1 - Math.pow(1 + monthlyRate, -newTermMonths));
  return { availableEquity, estimatedNewPayment: newPayment, ltv, isEstimate: true };
}
```

**_Validates: Requirements 4.1–4.5_**

---

## Groq API Integration

**Location:** `src/engine/groqClient.ts`

The Groq client constructs a structured prompt and calls the Groq Chat Completions API. The API key is read from `import.meta.env.VITE_GROQ_API_KEY`, which is set in a `.env` file at the project root.

### Prompt Structure

```typescript
function buildPrompt(state: AppState): string {
  return `
You are a compassionate financial assistant helping a borrower who is concerned about an upcoming missed loan payment. Your tone should be warm, sincere, direct, and free of financial jargon. Never imply fault or judgment. Use "you" and "your loan" throughout.

Borrower context:
- Loan type: ${state.loan.loanType}
- Remaining balance: ${formatCurrency(state.loan.balance)}
- Monthly payment: ${formatCurrency(state.loan.monthlyPayment)}
- Payments at risk: ${state.situation.paymentsAtRisk}
- Has other loans of concern: ${state.situation.hasOtherLoans}
- Currently on time with payments: ${state.situation.isCurrentOnPayments}

Recommended options (in ranked order):
${state.eligibleOptions.map((opt, i) => `
${i + 1}. ${formatOptionName(opt.type)}
   - ${formatImpactSummary(opt.impact)}
   - Fee: ${opt.isFeeWaived ? 'Waived' : formatCurrency(opt.impact.fee ?? 0)}
   ${opt.showLimitedReachCallout ? '- Note: This option only addresses one payment.' : ''}
`).join('')}

For each option, write 2–3 sentences explaining:
1. What it means in plain language
2. Why it's being suggested for this borrower's situation
3. What they should expect next if they choose it

If the borrower has other loans of concern, acknowledge their broader situation briefly and naturally — do not suggest they restart this tool.

If the borrower is already past due, lead with empathy before presenting options.
${state.situation.paymentsAtRisk !== 'one' ? 
  'Note that the borrower expects to have difficulty with multiple payments — the narrative should reflect this reality honestly.' : ''}
`.trim();
}
```

### API Call

```typescript
async function fetchNarrative(prompt: string): Promise<NarrativeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000); // Req 5.4: 10s timeout
  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 800,
        temperature: 0.4,  // Low temperature for consistent, professional output
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    return { text: data.choices[0].message.content, status: 'success' };
  } catch {
    clearTimeout(timeout);
    return { text: null, status: 'error' };
  }
}
```

**Error handling (Req 5.4, 5.5):** Any failure — network error, timeout, non-200 response — returns `status: 'error'`. The UI shows results without narrative and displays: "We weren't able to load the full summary right now. Your options and their details are shown below." No raw error message is ever exposed.

**_Validates: Requirements 5.1–5.5, 9.2_**

---

## Progressive Disclosure

Progressive disclosure is managed in `OptionDetailPage`. When the borrower taps an option card to expand it, the component checks whether all required eligibility inputs for that option exist in `AppState.situation`. If any are missing, it renders an inline question before the detail view.

Required inputs per option:
- **Skip-a-Pay:** `skipPayUsedCount`
- **Payment Deferral:** `skipPayUsedCount` (shared rule), plus prompts for `deferralMonths` (2 or 3) if not yet collected
- **Refinance / Cash-Out Refi / Hardship:** no additional inputs required

Once answered, the input is dispatched to AppContext and the eligibility engine re-runs. The results list updates in place without resetting the questionnaire.

**_Validates: Requirements 6.1–6.4_**

---

## Pending Requests Persistence

**Location:** `src/utils/localStorage.ts`

```typescript
interface SubmittedRequest {
  id: string;               // UUID, generated at submission time
  submittedAt: string;      // ISO 8601 timestamp
  selectedOption: OptionType;
  loanType: 'auto' | 'personal';
  borrowerName: string;
  contactMethod: 'phone' | 'email';
  contactDetails: string;
  status: 'Pending';        // Always 'Pending' in v1; extensible for future status updates
}

const STORAGE_KEY = 'payment_assist_requests';

export function saveRequest(request: SubmittedRequest): void {
  const existing = loadRequests();
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...existing, request]));
}

export function loadRequests(): SubmittedRequest[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
  } catch {
    return [];
  }
}
```

The `PendingRequestsPage` reads from localStorage on mount and renders a list of submitted requests sorted by most recent first. Each entry shows the option type, submission date, loan type, and status badge.

**_Validates: Requirement 7.6_**

---

## Routing

```typescript
// App.tsx
<Routes>
  <Route path="/" element={<WelcomePage />} />
  <Route path="/questionnaire" element={<QuestionnairePage />} />
  <Route path="/results" element={<ResultsPage />} />
  <Route path="/results/:optionType" element={<OptionDetailPage />} />
  <Route path="/submit" element={<SubmitPage />} />
  <Route path="/confirmation" element={<ConfirmationPage />} />
  <Route path="/pending" element={<PendingRequestsPage />} />
</Routes>
```

The `RestartButton` (available on all screens after Welcome) dispatches a `RESET` action to AppContext, clearing all state, then navigates to `/`.

**_Validates: Requirements 7, 10.5_**

---

## Error Handling

| Scenario | Behavior |
|----------|----------|
| Required field missing or invalid | Inline validation error on the field; form does not advance |
| Groq API timeout (>10s) | Results shown without narrative; non-blocking notice displayed |
| Groq API non-200 response | Same as timeout |
| Groq API network failure | Same as timeout |
| localStorage read failure | Returns empty array; no crash |
| localStorage write failure | Silently swallowed; confirmation screen still shown |
| No eligible options (except Hardship) | Hardship-only results screen with explanatory copy |

**_Validates: Requirements 1.3, 3.7, 5.4, 5.5_**

---

## Data Flow

```mermaid
sequenceDiagram
    participant B as Borrower
    participant Q as Questionnaire
    participant S as AppState
    participant E as Eligibility Engine
    participant F as Financial Calculator
    participant G as Groq API
    participant R as Results Screen

    B->>Q: Completes each step
    Q->>S: Dispatches LOAN_CONTEXT, SITUATION_CONTEXT
    S->>E: evaluateEligibility(loan, situation, config)
    E->>F: calcImpact(loan, optionType)
    F-->>E: FinancialImpact
    E-->>S: RankedOption[]
    S->>G: fetchNarrative(prompt)
    G-->>S: NarrativeResult
    S->>R: Renders options + impacts + narrative
    B->>R: Selects option
    R->>S: Dispatches SELECTED_OPTION
```

---

## Testing Strategy

Given the time constraint, testing is focused on the highest-value areas.

**Unit tests (Vitest):**
- `financialCalculator.ts` — verify calculation correctness for each option type with known inputs and expected outputs. These are pure functions and straightforward to test exhaustively.
- `eligibilityEngine.ts` — verify correct option inclusion/exclusion for each rule combination, and correct ranking adjustments for multi-payment scenarios.
- `localStorage.ts` — verify save/load round-trip and graceful failure on corrupt data.

**Component smoke tests (Vitest + React Testing Library):**
- `QuestionnairePage` — verify step progression, back navigation, and that the vehicle value step is shown/hidden based on loan type.
- `ResultsPage` — verify that options render, loading state appears, and the error notice shows when narrative is unavailable.

**Manual verification:**
- Full happy path: auto loan, good standing, one payment at risk → Skip-a-Pay ranked first with correct numbers
- Multi-payment path: `paymentsAtRisk = 'four-or-more'` → Deferral ranked first with callout on Skip-a-Pay
- Past-due path: → Hardship only, correct copy tone
- Groq failure: disconnect network → results show without narrative, notice displayed
- Persistence: submit request, reload page → request appears in Pending Requests

**_Validates: Requirements 1.3, 3, 4, 5.4, 7_**

---

## Components and Interfaces

### Eligibility Engine Interface

```typescript
// src/engine/eligibilityEngine.ts
export function evaluateEligibility(
  loan: LoanContext,
  situation: SituationContext,
  config: EligibilityConfig
): RankedOption[]
```

### Financial Calculator Interface

```typescript
// src/engine/financialCalculator.ts
export function calcSkipAPay(loan: LoanContext, config: EligibilityConfig): FinancialImpact
export function calcDeferral(loan: LoanContext, months: 2 | 3, config: EligibilityConfig): FinancialImpact
export function calcRefinanceEstimate(loan: LoanContext): FinancialImpact
export function calcCashOutRefi(loan: LoanContext): FinancialImpact
```

### Groq Client Interface

```typescript
// src/engine/groqClient.ts
export async function fetchNarrative(state: AppState): Promise<NarrativeResult>
```

### localStorage Utility Interface

```typescript
// src/utils/localStorage.ts
export function saveRequest(request: SubmittedRequest): void
export function loadRequests(): SubmittedRequest[]
```

### AppContext Interface

```typescript
// src/context/AppContext.tsx
export function useAppState(): AppState
export function useAppDispatch(): Dispatch<AppAction>

type AppAction =
  | { type: 'SET_LOAN_CONTEXT'; payload: LoanContext }
  | { type: 'SET_SITUATION_CONTEXT'; payload: SituationContext }
  | { type: 'SET_ELIGIBLE_OPTIONS'; payload: RankedOption[] }
  | { type: 'SET_GROQ_NARRATIVE'; payload: NarrativeResult }
  | { type: 'SET_GROQ_STATUS'; payload: 'idle' | 'loading' | 'success' | 'error' }
  | { type: 'SET_SELECTED_OPTION'; payload: OptionType }
  | { type: 'ADD_SUBMITTED_REQUEST'; payload: SubmittedRequest }
  | { type: 'RESET' }
```

---

## Data Models

```typescript
// Loan input collected from the borrower
interface LoanContext {
  loanType: 'auto' | 'personal';
  balance: number;
  annualRate: number;
  monthlyPayment: number;
  remainingPayments: number;
  originalTermMonths: number;
  hasAutopay: boolean;
  vehicleValue?: number; // auto only
}

// Situation input collected from the borrower
interface SituationContext {
  isCurrentOnPayments: boolean;
  skipPayUsedCount: number;
  paymentsAtRisk: 'one' | 'two-to-three' | 'four-or-more';
  hasOtherLoans: boolean;
}

// Output of the eligibility engine
interface RankedOption {
  type: 'skip-a-pay' | 'deferral' | 'refinance' | 'cash-out-refi' | 'hardship';
  rank: number;
  impact: FinancialImpact;
  showLimitedReachCallout: boolean;
  isFeeWaived: boolean;
}

// Output of the financial calculator
interface FinancialImpact {
  additionalInterest?: number;
  fee?: number;
  newPayoffDate?: Date;
  termExtensionMonths?: number;
  estimatedNewPayment?: number;
  availableEquity?: number;
  ltv?: number;
  isEstimate?: boolean;
}

// LLM narrative result
interface NarrativeResult {
  text: string | null;
  status: 'success' | 'error';
}

// Persisted submission record
interface SubmittedRequest {
  id: string;
  submittedAt: string;
  selectedOption: RankedOption['type'];
  loanType: 'auto' | 'personal';
  borrowerName: string;
  contactMethod: 'phone' | 'email';
  contactDetails: string;
  status: 'Pending';
}

// Eligibility configuration (institution-overridable)
interface EligibilityConfig {
  skipAPay: {
    minLoanAgeMonths: number;
    maxUsageLast12Months: number;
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
```

---

## Environment Setup

```
# .env (not committed to git)
VITE_GROQ_API_KEY=your_key_here
```

A `.env.example` file is committed to the repository documenting the required variable. The `.gitignore` includes `.env`.

---

## Correctness Properties

The eligibility engine and financial calculator are pure functions with bounded input domains. Example-based unit tests cover all rule combinations; the properties below document the invariants those tests verify.

### Property 1: Fee Waiver Consistency

When autopay is set, the fee is always zero for Skip-a-Pay and Deferral. For all valid `LoanContext` inputs where `hasAutopay = true`, `calcSkipAPay` and `calcDeferral` SHALL return `impact.fee === 0`.

**Validates: Requirements 4.1, 4.2**

### Property 2: Interest Impact is Always Positive

Deferring payments always increases total interest paid. For all valid `LoanContext` inputs with `balance > 0` and `annualRate > 0`, `calcSkipAPay` and `calcDeferral` SHALL return `additionalInterest > 0`.

**Validates: Requirements 4.1, 4.2**

### Property 3: Payoff Date Monotonicity

Deferring more months always produces a later payoff date. For any valid loan, `calcDeferral(loan, 3).newPayoffDate` SHALL be strictly after `calcDeferral(loan, 2).newPayoffDate`.

**Validates: Requirements 4.2**

