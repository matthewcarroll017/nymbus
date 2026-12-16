# Implementation Plan: Payment Assist

## Overview

Implementation language: TypeScript (React 18 + Vite, Tailwind CSS, Vitest, React Testing Library, fast-check). The app lives in a subfolder, `payment-assist-app/`, at the workspace root. All `src/` paths below are relative to that subfolder, matching design.md. Pure logic (calculator, eligibility engine) is built and tested first, then state and integrations, then UI, then accessibility and polish.

## Tasks

- [ ] 1. Scaffold the project and tooling
  - [ ] 1.1 Verify Node.js and create the Vite project
    - Confirm `node --version` and `npm --version` work in the terminal; install Node 18+ first if needed (Node was unavailable earlier in this workspace)
    - Scaffold a Vite React + TypeScript app inside a new `payment-assist-app/` subfolder at the workspace root
    - Install `react-router-dom`, `tailwindcss` (with PostCSS and autoprefixer), `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, and `fast-check`
    - _Requirements: 8.1_
  - [ ] 1.2 Configure Tailwind, Vitest, and environment files
    - Add Tailwind directives and content paths; configure Vitest with the `jsdom` environment and a setup file that loads `jest-dom`
    - Add `npm run test` (single run, `vitest --run`) and `npm run dev` scripts
    - Create `payment-assist-app/.env.example` containing `VITE_GROQ_API_KEY=your_key_here`; ensure `payment-assist-app/.gitignore` excludes `.env`
    - _Requirements: 5.1_

- [ ] 2. Define domain types, configuration, and shared utilities
  - [ ] 2.1 Create domain types
    - Create `src/types.ts` with `LoanContext`, `SituationContext` (including optional `deferralMonths`), `AppState`, `RankedOption`, the discriminated-union `FinancialImpact`, `NarrativeResult`, `SubmittedRequest`, `EligibilityConfig`, `OptionType`, and `AppAction` exactly as defined in design.md
    - _Requirements: 1.1, 2.1, 2.4, 2.5_
  - [ ] 2.2 Implement the eligibility configuration module
    - Create `src/config/eligibility.config.ts` exporting `DEFAULT_CONFIG` (skip-a-pay and deferral min loan age 6 months, max usage 2, fee $25, deferral minimum 3 remaining payments, cash-out max LTV 0.80)
    - Keep every threshold in this single module so an institution can override defaults without touching logic
    - _Requirements: 3.8_
  - [ ] 2.3 Implement formatting utilities
    - Create `src/utils/formatting.ts` with `formatCurrency` (USD) and `formatMonthYear` (e.g. "March 2028"), plus option display-name and impact-summary helpers used by the Groq prompt
    - _Requirements: 4.6_
  - [ ] 2.4 Implement input validation rules
    - Create `src/utils/validation.ts` implementing the min/max table from design.md (balance, annual rate, monthly payment, remaining payments, original term, vehicle value greater than balance) and returning plain-language error messages
    - _Requirements: 1.3_
  - [ ] 2.5 Write unit tests for validation and formatting
    - Cover each boundary (balance 0 rejected, rate 0 rejected, remaining payments 0 rejected, vehicle value equal to balance rejected) and currency/date output formats
    - _Requirements: 1.3, 4.6_

- [ ] 3. Build the financial calculator
  - [ ] 3.1 Implement calculator functions
    - Create `src/engine/financialCalculator.ts` with `calcPayoffDate`, `addMonths`, `calcSkipAPay`, `calcDeferral`, `calcRefinanceEstimate`, and `calcCashOutRefi` returning the `FinancialImpact` union members
    - Skip-a-pay interest is `balance × rate / 12`; fee is zero when `hasAutopay` is true; deferral fee is the per-month fee times months; cash-out new loan amount is balance plus available equity
    - Hardship returns `{ type: 'hardship' }` with no figures
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [ ] 3.2 Write unit tests with known-good fixtures
    - Use the design.md fixtures: $12,000 at 6.9% gives $69.00 interest and $25 fee for skip-a-pay; 2-month deferral gives $138.00 interest and $50 fee; 3-month deferral with autopay gives $207.00 and $0 fee; cash-out with balance 8000 and vehicle value 12000 gives equity 4000
    - Add a month-end rollover test for `addMonths` and a test that Hardship returns no figures
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [ ]* 3.3 Write property test for fee waiver consistency
    - **Property 1: Fee Waiver Consistency**
    - fast-check, at least 100 runs: for all valid loans with `hasAutopay = true`, `calcSkipAPay` and `calcDeferral` return `fee === 0`
    - **Validates: Requirements 4.1, 4.2**
    - _Requirements: 4.1, 4.2_
  - [ ]* 3.4 Write property test for positive interest impact
    - **Property 2: Interest Impact is Always Positive**
    - fast-check, at least 100 runs: for all valid loans with `balance > 0` and `annualRate > 0`, `additionalInterest > 0` for skip-a-pay and deferral
    - **Validates: Requirements 4.1, 4.2**
    - _Requirements: 4.1, 4.2_
  - [ ]* 3.5 Write property test for payoff date monotonicity
    - **Property 3: Payoff Date Monotonicity**
    - fast-check, at least 100 runs: for any valid loan, the 3-month deferral payoff date is strictly after the 2-month deferral payoff date
    - **Validates: Requirements 4.2**
    - _Requirements: 4.2_

- [ ] 4. Build the eligibility engine
  - [ ] 4.1 Implement `evaluateEligibility`
    - Create `src/engine/eligibilityEngine.ts` as a pure function `evaluateEligibility(loan, situation, config): RankedOption[]`
    - Apply skip-a-pay rules (good standing, fewer than max usage, loan age at least minimum), deferral rules (same plus minimum remaining payments after deferral), cash-out rule (auto only, LTV below threshold), and always include Hardship
    - Base order: Skip-a-Pay, Deferral, Refinance, Cash-Out Refinance, Hardship. When `paymentsAtRisk` is two-to-three or four-or-more, order becomes Deferral, Hardship, Skip-a-Pay (with `showLimitedReachCallout: true`), then the rest
    - When `isCurrentOnPayments` is false, exclude Skip-a-Pay and Deferral and rank Hardship first
    - Set `isFeeWaived` from `hasAutopay`; use `situation.deferralMonths` when present and default to 2 months for display until it is collected
    - _Requirements: 2.2, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2_
  - [ ] 4.2 Write unit tests for boundary and ranking cases
    - Implement every row of the design.md boundary table: usage 1 vs 2, deferral remaining payments 3 vs 2, LTV 0.7999 vs 0.800, loan age 6 vs 5 months
    - Add ranking tests: multi-payment reorder with callout flag, past-due override, Hardship-only result when nothing else qualifies
    - _Requirements: 2.2, 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7_

- [ ] 5. Checkpoint: calculator and engine
  - Run `npm run test`; ensure all calculator and engine tests pass. Ask the user if questions arise.

- [ ] 6. Build application state and persistence
  - [ ] 6.1 Implement AppContext and reducer
    - Create `src/context/AppContext.tsx` with `AppProvider`, `useAppState`, `useAppDispatch`, and a reducer handling every `AppAction` including `SET_DEFERRAL_MONTHS` and `RESET`
    - Retain collected inputs for the session so no question is asked twice
    - _Requirements: 6.4, 10.5_
  - [ ] 6.2 Implement localStorage persistence with tests
    - Create `src/utils/localStorage.ts` with `saveRequest` and `loadRequests` under the key `payment_assist_requests`
    - `loadRequests` returns `[]` on corrupt JSON; `saveRequest` swallows quota errors so the confirmation screen still renders
    - Test save/load round trip, corrupt data, and a mocked `QuotaExceededError`
    - _Requirements: 7.6_
  - [ ] 6.3 Implement route guard and page title hook with tests
    - Create `src/components/shared/RequireState.tsx` (redirects to `/` when the required state field is null) and `src/utils/usePageTitle.ts`
    - Test that `/results`, `/submit`, and `/confirmation` redirect to `/` with no state
    - _Requirements: 7.1, 8.3_

- [ ] 7. Build the Groq client
  - [ ] 7.1 Implement prompt builder, response parser, and API call
    - Create `src/engine/groqClient.ts` with `buildPrompt` (loan context, payments at risk, other-loans flag, ranked options with impacts and fee status, tone instructions, a note that the borrower may consider a due date change in future, and an instruction to respond with one "## Option Name" section per option capped at 1-2 sentences, since "what's next" is shown separately in the UI, not restated by the model)
    - Implement `parseNarrativeSections` to split the response on `## ` headers and map each section to its `RankedOption` by name; an option with no matching section simply renders without narrative text rather than failing the whole response
    - Implement `fetchNarrative(prompt, eligibleOptions, signal)` returning `{ narratives: Partial<Record<OptionType, string>>, status }`
    - Return `status: 'error'` with empty `narratives` for a missing key, non-OK response, abort, network failure, or unexpected response shape (check `choices[0].message.content` before use)
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 9.2, 9.3, 9.4_
  - [ ] 7.2 Write unit tests with a mocked fetch
    - Cover success with multiple sections, a response missing a section for one option (that option has no narrative, others still do), 401/500 responses, empty `choices`, abort, missing key, and that no raw error text is returned
    - Assert the prompt contains the tone and length instructions and omits any suggestion to restart the tool
    - _Requirements: 5.1, 5.4, 5.5, 9.2_

- [ ] 8. Build the application shell and shared components
  - [ ] 8.1 Build shared components
    - Create `ProgressBar` (with `role="progressbar"`, `aria-valuenow`, `aria-valuemin`, `aria-valuemax`, `aria-label`), `BackButton`, `RestartButton` (dispatches `RESET`, navigates to `/`), and `LoadingSpinner`
    - _Requirements: 1.4, 1.5, 10.4, 10.5_
  - [ ] 8.2 Build layout, router, and welcome page
    - Create `AppShell`, `NavBar` (with a link to Pending Requests), `App.tsx` routes wrapped in `RequireState` as specified in design.md, `main.tsx`, and `WelcomePage` with supportive opening copy
    - _Requirements: 7.6, 9.1, 9.4, 10.5_

- [ ] 9. Build the questionnaire
  - [ ] 9.1 Build step components
    - Create `StepLoanType`, `StepLoanDetails` (balance, rate, payment, remaining payments, original term, autopay toggle), `StepVehicleValue`, `StepPaymentStanding`, `StepSkipPayUsage`, `StepPaymentsAtRisk`, and `StepOtherLoans`
    - One primary question per screen, a plain-language "why we ask" hint linked with `aria-describedby`, smart input types, and `role="alert"` inline errors
    - _Requirements: 1.1, 1.2, 1.3, 2.1, 2.3, 2.4, 2.5, 10.1, 10.2, 10.3_
  - [ ] 9.2 Build `QuestionnairePage` orchestrator
    - Drive an ordered step array that skips the vehicle step for personal loans and the usage step for past-due borrowers
    - Validate with `validation.ts` before advancing, preserve data on back navigation, show progress, and on completion dispatch loan and situation, run `evaluateEligibility`, dispatch the options, and navigate to `/results`
    - _Requirements: 1.3, 1.4, 1.5, 2.2, 10.1, 10.4_
  - [ ]* 9.3 Write component smoke tests for the questionnaire
    - Verify step progression, back navigation retaining data, vehicle step shown only for auto loans, and inline errors blocking advance
    - _Requirements: 1.2, 1.3, 1.5_

- [ ] 10. Build results and progressive disclosure
  - [ ] 10.1 Build results components
    - Create `OptionCard`, `ImpactBadge` (formats interest, fee or "Fee waived" with the institution-conditions note, payoff month, and estimate labels), and `NarrativeBlock` (renders the 1-2 sentence narrative for that option's `OptionType`, plus a consistent "Next steps" line driven by UI copy, not the model)
    - Show the limited-reach callout on Skip-a-Pay when flagged, and display no figures for Hardship
    - Render a card without narrative text gracefully if its key is absent from `groqNarrative.narratives`
    - _Requirements: 3.6, 4.1, 4.2, 4.3, 4.4, 4.5, 5.3_
  - [ ] 10.2 Build `ResultsPage` with Groq integration
    - On mount, create an `AbortController` with a 10 second timeout, dispatch loading state, call `fetchNarrative(buildPrompt(state), state.eligibleOptions, signal)`, and abort on unmount
    - Show an `aria-live="polite"` loading message, then each `OptionCard` with its own narrative; on error show the options and impacts with the plain-language notice and no narrative text anywhere
    - Show the explanatory message when only Hardship is eligible
    - _Requirements: 3.7, 5.2, 5.3, 5.4, 5.5, 8.5, 9.5_
  - [ ] 10.3 Build `OptionDetailPage` with progressive disclosure
    - Check whether required inputs exist; if not, show the inline question (usage count, deferral months 2 or 3) before the detail view
    - On answer, dispatch to state, re-run the engine, and update results in place without resetting the questionnaire; never re-ask a collected question
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  - [ ]* 10.4 Write component tests for results and progressive disclosure
    - Verify options render, loading state appears, the error notice shows when the narrative fails, and answering usage count 2 removes Skip-a-Pay while count 1 keeps it
    - _Requirements: 5.2, 5.4, 6.2, 6.3_

- [ ] 11. Checkpoint: questionnaire and results
  - Run `npm run test`, then `npm run dev` and walk the happy path, multi-payment path, and past-due path manually. Ask the user if questions arise.

- [ ] 12. Build the submission flow
  - [ ] 12.1 Build `SubmitPage` and `ConfirmationPage`
    - Show a confirmation summary of the selected option and impact, then collect name, contact method, and contact details with inline validation that blocks submission on missing or invalid input
    - On valid submit, create a `SubmittedRequest` (`crypto.randomUUID()`, ISO timestamp, status "Pending"), save it, and show the confirmation with next-step expectations; add the loan officer note for Hardship, Refinance, and Cash-Out Refinance
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 9.1_
  - [ ] 12.2 Build `PendingRequestsPage`
    - Read requests on mount, list them newest first with option, date, loan type, and status badge, and show a friendly empty state
    - _Requirements: 7.6_
  - [ ]* 12.3 Write tests for submission and persistence
    - Verify invalid contact details block submission, a valid submission appears in Pending Requests after remount, and the confirmation still renders when storage writes fail
    - _Requirements: 7.3, 7.4, 7.6_

- [ ] 13. Accessibility, content, and responsive polish
  - [ ] 13.1 Apply accessibility requirements across pages
    - Move focus to each page's `h1` (`tabIndex={-1}`) on mount, call `usePageTitle` on every page, confirm visible focus indicators, label associations, and keyboard operability, and check text contrast meets 4.5:1
    - _Requirements: 8.2, 8.3, 8.4, 8.5_
  - [ ] 13.2 Review all copy for tone
    - Check static text, errors, loading states, and confirmation screens against the empathetic, non-judgmental, second-person standard; confirm past-due copy frames Hardship as a path forward
    - _Requirements: 9.1, 9.3, 9.4, 9.5_
  - [ ] 13.3 Verify responsive layout
    - Check every screen from 375px to 1440px with no horizontal scroll or clipped controls
    - _Requirements: 8.1_

- [ ] 14. Final checkpoint
  - Run `npm run test` and `npm run build`; add the Groq key to `.env` yourself, run the manual verification list from design.md, and update `README.md` with setup and run instructions. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster build. Property tests use fast-check with at least 100 iterations and map one-to-one to the three design properties.
- The Groq API key goes in `payment-assist-app/.env`, created by you, never committed.
- Until a borrower chooses 2 or 3 months, the deferral card shows figures for 2 months (task 4.1).
- The narrative is per-option, capped at 1-2 sentences each, with "what's next" handled as a consistent UI element rather than restated by the model (task 7.1, 10.1) — this keeps per-option scannability without the verbosity risk of longer per-card text.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["2.1"] },
    { "id": 3, "tasks": ["2.2", "2.3", "2.4"] },
    { "id": 4, "tasks": ["2.5", "3.1", "6.1", "6.2", "7.1"] },
    { "id": 5, "tasks": ["3.2", "3.3", "3.4", "3.5", "4.1", "6.3", "7.2", "8.1"] },
    { "id": 6, "tasks": ["4.2", "8.2", "9.1"] },
    { "id": 7, "tasks": ["5", "9.2"] },
    { "id": 8, "tasks": ["9.3", "10.1"] },
    { "id": 9, "tasks": ["10.2", "10.3"] },
    { "id": 10, "tasks": ["10.4", "12.1", "12.2"] },
    { "id": 11, "tasks": ["11", "12.3"] },
    { "id": 12, "tasks": ["13.1", "13.2", "13.3"] },
    { "id": 13, "tasks": ["14"] }
  ]
}
```
