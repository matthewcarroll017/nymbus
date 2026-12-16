# Design Document

## Overview

Payment Assist is a client-side React application. All business logic — eligibility evaluation, financial impact calculation, recommendation ranking — runs in the browser. The only external call is to the Groq API for narrative generation. There is no backend server.

This architecture keeps the build simple and fast, eliminates backend infrastructure, and makes the demo fully portable (runs locally with `npm run dev`, deployable as a static site). The integration points that would exist in a production deployment — core banking API for loan data pre-population and transaction submission — are explicitly stubbed and documented so the architecture can support them without redesign.

**Project location:** The application lives in a subfolder, `payment-assist-app/`, inside the workspace root — alongside `COLLABORATION.md`, `README.md`, and `.kiro/`. All `src/` paths below are relative to `payment-assist-app/`, and the `.env` file is created inside that subfolder, not the workspace root.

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

### Known Limitation: API Key Exposure

`VITE_GROQ_API_KEY` is a Vite public environment variable and is compiled into the client-side JavaScript bundle. In a browser DevTools inspection, the key is visible. This is acceptable for a demo but must not ship to production as-is.

**Production remediation:** Route Groq API calls through a thin server-side proxy (e.g. a Cloudflare Worker, Vercel Edge Function, or Express endpoint). The proxy holds the key server-side, the client calls the proxy, and the key is never exposed to the browser. The `groqClient.ts` module's fetch URL is the only thing that changes — the rest of the architecture is unaffected.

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
  deferralMonths?: 2 | 3;    // collected via progressive disclosure when deferral is selected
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
│   │   ├── LoadingSpinner.tsx
│   │   └── RequireState.tsx       # Route guard: redirects to / if required state is null
│   └── layout/
│       ├── AppShell.tsx
│       └── NavBar.tsx
└── utils/
    ├── formatting.ts              # Currency, date formatting (Req 4.6)
    ├── localStorage.ts            # Read/write pending requests
    └── usePageTitle.ts            # document.title hook for each page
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

### Payoff Date Helper

```typescript
// Used by all calculator functions that extend the loan term
function calcPayoffDate(loan: LoanContext): Date {
  const today = new Date();
  const payoffDate = new Date(today);
  payoffDate.setMonth(payoffDate.getMonth() + loan.remainingPayments);
  return payoffDate;
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}
```

**Month-rollover note:** JavaScript's `setMonth()` rolls over at month boundaries — adding 1 month to January 31 produces March 3 (or March 2 in a leap year), not February 28. For payoff date display purposes this is acceptable and consistent, but unit tests must assert the exact behavior for month-end dates so the display is predictable. The displayed output is formatted as month and year only (e.g. "March 2028"), which eliminates the day-level ambiguity from the user-facing output.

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
  // New loan amount = remaining balance + full available equity (borrower receives equity as cash)
  const newLoanAmount = loan.balance + availableEquity;
  const newTermMonths = loan.remainingPayments + 12;
  const monthlyRate = loan.annualRate / 12;
  const newPayment = (newLoanAmount * monthlyRate) /
    (1 - Math.pow(1 + monthlyRate, -newTermMonths));
  return { availableEquity, estimatedNewPayment: newPayment, ltv, isEstimate: true };
}
```

Note: The new loan amount includes the full available equity. In practice underwriting may approve a lesser amount; the display is labeled as an estimate pending underwriting review.

**_Validates: Requirements 4.1–4.5_**

---

## Input Validation Rules

All numeric inputs are validated before the questionnaire advances. The following minimum and maximum constraints apply and must be enforced with inline error messages:

| Field | Minimum | Maximum | Error on invalid |
|-------|---------|---------|-----------------|
| `balance` | $1 | $10,000,000 | "Please enter a valid loan balance greater than $0" |
| `annualRate` | 0.001 (0.1%) | 1.0 (100%) | "Please enter a valid interest rate between 0.1% and 100%" |
| `monthlyPayment` | $1 | $100,000 | "Please enter a valid monthly payment amount" |
| `remainingPayments` | 1 | 600 | "Please enter a number of remaining payments between 1 and 600" |
| `originalTermMonths` | 1 | 600 | "Please enter a valid loan term" |
| `vehicleValue` (auto only) | `balance + $1` | $10,000,000 | "Vehicle value must be greater than your remaining balance for equity calculation" |

**Key constraint:** `vehicleValue` must be strictly greater than `balance`. If `vehicleValue ≤ balance`, LTV ≥ 1.0 and equity is zero or negative — Cash-Out Refinance is ineligible and the vehicle value field should show an explanatory message rather than a generic error.

**Zero-value guard:** `balance = 0` and `annualRate = 0` produce $0 interest impact for all options, making the results meaningless. Both fields enforce a minimum of above zero.

**`remainingPayments = 0` guard:** Payoff date would be today or in the past. This input must be rejected with the minimum constraint above.

**_Validates: Requirements 1.3_**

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

Respond with one labeled section per option, in the format "## <option name>" followed by exactly 1-2 sentences. Each section should explain what the option means in plain language and why it's being suggested for this borrower's situation. Do not restate what they should expect next — that is shown separately in the interface. Keep each section tight; a borrower who is stressed will skim, not read, so every sentence must earn its place.

If the borrower has other loans of concern, acknowledge their broader situation briefly and naturally in the first section only — do not suggest they restart this tool.

If the borrower is already past due, lead with empathy in the first section before presenting options.
${state.situation.paymentsAtRisk !== 'one' ? 
  'Note that the borrower expects to have difficulty with multiple payments — the narrative should reflect this reality honestly.' : ''}
`.trim();
}
```

**Parsing:** `fetchNarrative` splits the response on `## ` headers and maps each section to its corresponding `RankedOption` by matching the option name, producing a `Record<OptionType, string>` rather than one block of text. If parsing fails to find a matching section for an option (e.g. the model didn't follow the format), that option simply renders without narrative text while others still show theirs — a partial-success path rather than an all-or-nothing failure.

### API Call

```typescript
async function fetchNarrative(
  prompt: string,
  eligibleOptions: RankedOption[],
  signal: AbortSignal
): Promise<NarrativeResult> {
  // Guard: if key is missing, return error immediately rather than sending a useless request
  if (!import.meta.env.VITE_GROQ_API_KEY) {
    console.warn('VITE_GROQ_API_KEY is not set. Narrative generation is unavailable.');
    return { narratives: {}, status: 'error' };
  }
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
        max_tokens: 500, // Lower cap now that output is 1-2 sentences per option, not 2-3
        temperature: 0.4,
      }),
      signal,  // AbortSignal passed in from the calling component's useEffect
    });
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    // Defensive check: validate response shape before accessing nested properties
    if (!data?.choices?.[0]?.message?.content) {
      throw new Error('Unexpected response shape');
    }
    const narratives = parseNarrativeSections(data.choices[0].message.content, eligibleOptions);
    return { narratives, status: 'success' };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      // Component unmounted or timeout fired — not an error, just ignore
      return { narratives: {}, status: 'error' };
    }
    return { narratives: {}, status: 'error' };
  }
}

// Splits the "## Option Name" formatted response into a map keyed by option type.
// If a section is missing for a given option, that key is simply absent —
// the UI renders that option without narrative text rather than failing entirely.
function parseNarrativeSections(
  text: string,
  eligibleOptions: RankedOption[]
): Partial<Record<RankedOption['type'], string>> {
  const result: Partial<Record<RankedOption['type'], string>> = {};
  const sections = text.split(/^##\s+/m).slice(1); // drop any preamble before the first header
  for (const section of sections) {
    const [headerLine, ...rest] = section.split('\n');
    const match = eligibleOptions.find(
      opt => formatOptionName(opt.type).toLowerCase() === headerLine.trim().toLowerCase()
    );
    if (match) {
      result[match.type] = rest.join('\n').trim();
    }
  }
  return result;
}
```

**Calling pattern in `ResultsPage`:** The component creates an `AbortController`, passes its signal to `fetchNarrative`, and cancels in the `useEffect` cleanup. A separate `setTimeout` of 10 seconds also calls `controller.abort()` to enforce the timeout requirement.

```typescript
// ResultsPage.tsx — Groq fetch with cleanup
useEffect(() => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  dispatch({ type: 'SET_GROQ_STATUS', payload: 'loading' });
  fetchNarrative(buildPrompt(state), state.eligibleOptions!, controller.signal).then(result => {
    clearTimeout(timeout);
    dispatch({ type: 'SET_GROQ_NARRATIVE', payload: result });
    dispatch({ type: 'SET_GROQ_STATUS', payload: result.status });
  });
  return () => {
    clearTimeout(timeout);
    controller.abort(); // Cancel if component unmounts before fetch completes
  };
}, []); // Runs once when results screen mounts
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

## Accessibility

The application targets WCAG 2.2 AA compliance (the current published standard; WCAG 3.0 is in draft and not yet adopted).

### Focus Management on Route Transitions

React Router does not move focus on navigation. Each page component must move focus to its primary heading on mount:

```typescript
// Pattern used in every Page component
const headingRef = useRef<HTMLHeadingElement>(null);
useEffect(() => {
  headingRef.current?.focus();
}, []);
// <h1 ref={headingRef} tabIndex={-1}>...</h1>
```

`tabIndex={-1}` makes the heading programmatically focusable without adding it to the tab order.

### Form Validation Error Announcements

Inline validation errors use `role="alert"` so they are announced immediately by screen readers when they appear:

```tsx
{error && <p role="alert" className="text-red-600 text-sm mt-1">{error}</p>}
```

### Input Hint Association

Every "why we're asking this" hint text (Req 10.2) is associated with its input via `aria-describedby`:

```tsx
<label htmlFor="balance">Outstanding balance</label>
<p id="balance-hint">This helps us calculate the exact cost of each option for your loan.</p>
<input id="balance" aria-describedby="balance-hint" type="number" ... />
```

### Progress Bar ARIA

```tsx
<div
  role="progressbar"
  aria-valuenow={currentStep}
  aria-valuemin={1}
  aria-valuemax={totalSteps}
  aria-label={`Step ${currentStep} of ${totalSteps}`}
>
  {/* visual bar */}
</div>
```

### Loading State Announcement

The Groq loading spinner uses an `aria-live` region (already in requirements 8.5):

```tsx
<div aria-live="polite" aria-atomic="true">
  {groqStatus === 'loading' && <span>Reviewing your options, please wait…</span>}
</div>
```

### Document Title Updates

Each page sets `document.title` on mount for screen reader navigation and browser history clarity:

```typescript
// utils/usePageTitle.ts
export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} — Payment Assist`;
    return () => { document.title = 'Payment Assist'; };
  }, [title]);
}
```

Used in every page component: `usePageTitle('Your Options')`, `usePageTitle('Submit Request')`, etc.

---

## Routing

```typescript
// App.tsx
<Routes>
  <Route path="/" element={<WelcomePage />} />
  <Route path="/questionnaire" element={<QuestionnairePage />} />
  <Route path="/results" element={<RequireState field="eligibleOptions"><ResultsPage /></RequireState>} />
  <Route path="/results/:optionType" element={<RequireState field="eligibleOptions"><OptionDetailPage /></RequireState>} />
  <Route path="/submit" element={<RequireState field="selectedOption"><SubmitPage /></RequireState>} />
  <Route path="/confirmation" element={<RequireState field="selectedOption"><ConfirmationPage /></RequireState>} />
  <Route path="/pending" element={<PendingRequestsPage />} />
</Routes>
```

**Route guards:** `RequireState` is a wrapper component that reads AppState and redirects to `/` if the required state field is null. This prevents crashes when a user navigates directly to a post-questionnaire URL with no session state.

```typescript
// components/shared/RequireState.tsx
function RequireState({ field, children }: { field: keyof AppState; children: ReactNode }) {
  const state = useAppState();
  if (state[field] === null) return <Navigate to="/" replace />;
  return <>{children}</>;
}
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

### Eligibility Engine Boundary Test Cases

The following boundary values must be explicitly tested to guard against off-by-one errors in comparison operators:

| Test case | Input | Expected result |
|-----------|-------|----------------|
| Skip-a-Pay at max usage boundary | `skipPayUsedCount = 1` | Eligible |
| Skip-a-Pay exceeds max usage | `skipPayUsedCount = 2` | Ineligible |
| Deferral remaining payments — just eligible | `remainingPayments = 6`, deferral 3 months → 3 remaining | Eligible |
| Deferral remaining payments — just ineligible | `remainingPayments = 5`, deferral 3 months → 2 remaining | Ineligible |
| Cash-Out Refi LTV — just eligible | `balance = 7999`, `vehicleValue = 10000` → LTV = 0.7999 | Eligible |
| Cash-Out Refi LTV — at threshold | `balance = 8000`, `vehicleValue = 10000` → LTV = 0.800 | Ineligible |
| Loan age — just eligible | `originalTermMonths - remainingPayments = 6` months | Eligible |
| Loan age — just ineligible | `originalTermMonths - remainingPayments = 5` months | Ineligible |
| Multi-payment ranking | `paymentsAtRisk = 'four-or-more'` | Deferral rank 1, Hardship rank 2, Skip-a-Pay rank 3 with `showLimitedReachCallout = true` |
| Past-due override | `isCurrentOnPayments = false` | Only Refinance, Cash-Out Refi, Hardship in results |

### Financial Calculator Known-Good Test Cases

The following inputs and expected outputs must be used as unit test fixtures:

**Skip-a-Pay:**
- Input: `balance = 12000`, `annualRate = 0.069`, `hasAutopay = false`
- Expected: `additionalInterest = 69.00`, `fee = 25`, `termExtensionMonths = 1`

**Skip-a-Pay with autopay:**
- Input: same as above, `hasAutopay = true`
- Expected: `fee = 0`

**Payment Deferral (2 months):**
- Input: `balance = 12000`, `annualRate = 0.069`, `hasAutopay = false`, `months = 2`
- Expected: `additionalInterest = 138.00`, `fee = 50`, `termExtensionMonths = 2`

**Payment Deferral (3 months) with autopay:**
- Input: `balance = 12000`, `annualRate = 0.069`, `hasAutopay = true`, `months = 3`
- Expected: `additionalInterest = 207.00`, `fee = 0`, `termExtensionMonths = 3`

**Cash-Out Refi equity calculation:**
- Input: `balance = 8000`, `vehicleValue = 12000`
- Expected: `availableEquity = 4000`, `ltv = 0.667`

### Progressive Disclosure Re-evaluation Test Cases

| Test case | Setup | Action | Expected result |
|-----------|-------|--------|----------------|
| Skip-a-Pay becomes ineligible after disclosure | Borrower reaches results with `skipPayUsedCount` uncollected; skip-a-pay shown as pending | User answers `skipPayUsedCount = 2` via progressive disclosure | Skip-a-Pay removed from results; results list updates in place |
| Skip-a-Pay remains eligible after disclosure | Same setup | User answers `skipPayUsedCount = 1` | Skip-a-Pay remains in results with full detail shown |
| Deferral months collected | Deferral selected, `deferralMonths` uncollected | User selects 3 months | Financial impact recalculates with 3-month figures |

### Route Guard Test Cases

| Test case | Action | Expected result |
|-----------|--------|----------------|
| Direct navigation to results | Navigate to `/results` with no AppState | Redirect to `/` |
| Direct navigation to submit | Navigate to `/submit` with no AppState | Redirect to `/` |
| Direct navigation to confirmation | Navigate to `/confirmation` with no AppState | Redirect to `/` |

### localStorage Edge Cases

| Test case | Setup | Expected result |
|-----------|-------|----------------|
| Corrupt data in localStorage | Set `payment_assist_requests` to `"not valid json"` | `loadRequests()` returns `[]`, no crash |
| Storage quota exceeded | Mock `localStorage.setItem` to throw `QuotaExceededError` | Confirmation screen still renders; no crash |
| Multiple requests persist | Submit 3 requests across page reloads | All 3 appear in Pending Requests, sorted most recent first |

**Manual verification:**
- Full happy path: auto loan, good standing, one payment at risk → Skip-a-Pay ranked first with correct numbers
- Multi-payment path: `paymentsAtRisk = 'four-or-more'` → Deferral ranked first with callout on Skip-a-Pay
- Past-due path: → Hardship only, correct copy tone
- Groq failure: disconnect network → results show without narrative, notice displayed
- Persistence: submit request, reload page → request appears in Pending Requests
- Input validation: enter `balance = 0` → inline error; enter `vehicleValue < balance` → explanatory message

**_Validates: Requirements 1.3, 3, 4, 5.4, 6, 7_**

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
export function buildPrompt(state: AppState): string
export async function fetchNarrative(
  prompt: string,
  eligibleOptions: RankedOption[],
  signal: AbortSignal
): Promise<NarrativeResult>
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
  | { type: 'SET_DEFERRAL_MONTHS'; payload: 2 | 3 }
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
  deferralMonths?: 2 | 3; // collected via progressive disclosure
}

// Output of the eligibility engine
interface RankedOption {
  type: 'skip-a-pay' | 'deferral' | 'refinance' | 'cash-out-refi' | 'hardship';
  rank: number;
  impact: FinancialImpact;
  showLimitedReachCallout: boolean;
  isFeeWaived: boolean;
}

// Output of the financial calculator — discriminated union per option type
type FinancialImpact =
  | { type: 'skip-a-pay'; additionalInterest: number; fee: number; newPayoffDate: Date; termExtensionMonths: 1 }
  | { type: 'deferral'; additionalInterest: number; fee: number; newPayoffDate: Date; termExtensionMonths: 2 | 3 }
  | { type: 'refinance'; estimatedNewPayment: number; isEstimate: true }
  | { type: 'cash-out-refi'; estimatedNewPayment: number; availableEquity: number; ltv: number; isEstimate: true }
  | { type: 'hardship' }

// LLM narrative result — one narrative per option, keyed by option type
interface NarrativeResult {
  narratives: Partial<Record<RankedOption['type'], string>>;
  status: 'success' | 'error';
}

// Persisted submission record
interface SubmittedRequest {
  id: string;               // Generated via crypto.randomUUID() at submission time
  submittedAt: string;      // ISO 8601 timestamp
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
# payment-assist-app/.env (not committed to git)
VITE_GROQ_API_KEY=your_key_here
```

A `.env.example` file is committed to the repository inside `payment-assist-app/` documenting the required variable. The `.gitignore` includes `.env`.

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

