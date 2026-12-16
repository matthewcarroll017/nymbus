# Requirements Document

## Introduction

"Payment Assist" is a standalone web application that helps borrowers with auto or personal loans navigate an upcoming missed payment. When a borrower knows they cannot make an upcoming payment but does not know what to do, the tool walks them through a focused questionnaire, evaluates their eligibility for available relief options using real financial logic, and surfaces a ranked set of recommendations with calculated impact. The borrower can then select an option and submit a request, which is confirmed in-app.

The application is designed as a high-fidelity, production-ready demonstration. Loan data is entered manually by the borrower rather than pulled from a core banking system. The submission action is confirmed in-app but not transmitted to a live institution. The architecture explicitly supports future integration with a core banking API.

## Glossary

| Term | Definition |
|------|------------|
| **Borrower** | The end user of the application; a person with an active auto or personal loan who is at risk of missing an upcoming payment |
| **Loan** | An active auto or personal installment loan with a fixed monthly payment, interest rate, and remaining term |
| **Payment Relief Option** | A formal product or program offered by a financial institution to help a borrower avoid a missed payment (e.g., skip-a-pay, deferral, due date change) |
| **Eligibility Engine** | The deterministic logic module that evaluates which Payment Relief Options a borrower qualifies for based on their loan context and usage history |
| **Recommendation** | A ranked Payment Relief Option output by the Eligibility Engine, accompanied by a calculated financial impact and an LLM-generated plain-language narrative |
| **Financial Impact** | The calculated effect of a Payment Relief Option on the borrower's loan — including change in total interest paid, change in payoff date, and any applicable fees |
| **Skip-a-Pay** | A Payment Relief Option that defers one monthly payment to the end of the loan term, extending the term by one month and accruing additional interest |
| **Payment Deferral** | A Payment Relief Option that defers two or three monthly payments to the end of the loan term, extending the term accordingly |
| **Due Date Change** | A loan servicing option that moves the monthly payment due date forward or backward by up to 30 days, taking effect on the next billing cycle. Not a primary relief option — referenced in narrative copy as a future consideration |
| **Hardship Program** | A Payment Relief Option involving a loan modification (rate reduction, term extension, or payment reduction) that requires human review by a loan officer |
| **Refinance** | A referral-path option in which the borrower opens a new loan to pay off the existing one, typically to reduce the monthly payment by extending the term |
| **Cash-Out Refinance** | An auto-loan-specific referral-path option in which the borrower refinances for more than the remaining balance, receiving the equity difference as cash |
| **LTV Ratio** | Loan-to-Value ratio; remaining loan balance divided by current vehicle value. Used to determine cash-out refinance eligibility |
| **Progressive Disclosure** | A UX pattern in which additional questions are shown only when relevant to a specific option the borrower has indicated interest in |
| **Groq API** | The third-party LLM API used to generate plain-language recommendation narratives from structured loan and eligibility data |
| **Stubbed Integration** | An architectural placeholder that simulates the behavior of a real core banking API call without transmitting data to an external system |

## Requirements

---

### Requirement 1: Loan Context Intake

**User Story:** As a borrower who cannot make an upcoming payment, I want to enter my loan details so the application can calculate my options accurately.

#### Acceptance Criteria

1.1 WHEN the borrower starts the application, THE system SHALL present a multi-step questionnaire that collects loan type (auto or personal), outstanding principal balance, annual interest rate, current monthly payment amount, remaining number of payments, original loan term in months, and whether the borrower has automatic payments set up on this loan.

1.2 WHEN the borrower selects auto as the loan type, THE system SHALL additionally collect the vehicle's approximate current market value to support equity and LTV calculations.

1.3 WHEN the borrower submits a loan context step, IF any required field is missing or contains a non-numeric value where a number is expected, THEN THE system SHALL display an inline validation error on the offending field and SHALL NOT advance to the next step.

1.4 THE system SHALL display a progress indicator showing the borrower's current position in the questionnaire flow at all times.

1.5 WHEN the borrower is on any step after the first, THE system SHALL provide a back navigation control that returns them to the previous step without clearing data already entered.

---

### Requirement 2: Situation Assessment

**User Story:** As a borrower, I want to describe my current payment situation so the application can determine which relief options are appropriate for my circumstances.

#### Acceptance Criteria

2.1 WHEN the borrower has completed the loan context intake, THE system SHALL ask whether the borrower is currently in good standing (no missed or late payments) or already past due.

2.2 WHEN the borrower indicates they are already past due, THE system SHALL immediately surface the Hardship Program option as the primary recommendation and SHALL suppress Skip-a-Pay and Payment Deferral from the results, as these options require current standing.

2.3 WHEN the borrower indicates they are in good standing, THE system SHALL ask how many Skip-a-Pay or Deferral transactions have been used on this loan in the past 12 months.

2.4 THE system SHALL ask the borrower how many future payments they expect to have difficulty making (one, two to three, or four or more). This input SHALL influence recommendation ranking and SHALL be passed to the Groq API as context.

2.5 THE system SHALL ask the borrower whether they have any other loans with this institution that they are also concerned about (yes or no). IF yes, THE system SHALL pass this signal to the Groq API so the generated narrative acknowledges the broader financial situation throughout, without directing the borrower to re-use the tool for the other loan.

---

### Requirement 3: Eligibility Engine

**User Story:** As a borrower, I want the application to automatically determine which relief options I qualify for based on my loan details and history, so I only see options that are actually available to me.

#### Acceptance Criteria

3.1 THE system SHALL evaluate Skip-a-Pay eligibility using the following default rules: the borrower is in good standing, fewer than 2 Skip-a-Pay or Deferral transactions have been used in the past 12 months, and the loan has been open for at least 6 months.

3.2 THE system SHALL evaluate Payment Deferral eligibility using the same rules as Skip-a-Pay (3.1), with the additional constraint that the borrower must have at least 3 payments remaining after the deferral period ends.

3.3 THE system SHALL always include Hardship Program as an available option regardless of standing or usage history, as a human-reviewed fallback.

3.4 WHERE the loan type is auto, THE system SHALL evaluate Cash-Out Refinance eligibility by calculating the LTV ratio (remaining balance divided by current vehicle value) and surfacing the option IF the LTV ratio is below 0.80.

3.5 THE system SHALL rank eligible options in the following default order: Skip-a-Pay → Payment Deferral → Refinance → Cash-Out Refinance → Hardship Program (most complex, requires human review).

3.6 WHEN the borrower indicates they expect to miss two or more future payments, THE system SHALL promote Payment Deferral and Hardship Program higher in the ranking and SHALL display a contextual callout on the Skip-a-Pay recommendation noting that it addresses only one missed payment and may not fully resolve a longer-term hardship.

3.7 IF no options other than Hardship Program are eligible, THEN THE system SHALL display a message explaining why standard options are unavailable and SHALL present Hardship Program as the sole recommendation with clear next steps.

3.8 THE system SHALL expose all eligibility thresholds (minimum loan tenure, maximum skip-a-pay usage, LTV threshold) as configurable values in a single configuration module, so that a financial institution can override defaults without modifying business logic.

---

### Requirement 4: Financial Impact Calculation

**User Story:** As a borrower, I want to see the real financial impact of each option — in dollars and dates — so I can make an informed decision rather than guessing at the consequences.

#### Acceptance Criteria

4.1 WHEN Skip-a-Pay is an eligible option, THE system SHALL calculate and display: the number of days the payoff date is extended (30), the additional interest accrued during the skipped month using the formula (outstanding balance × annual rate / 12), and the applicable fee (default $25). IF the borrower indicated they have automatic payments set up, THE system SHALL display the fee as waived and SHALL note that fee waiver eligibility may also depend on other factors their institution defines.

4.2 WHEN Payment Deferral is an eligible option, THE system SHALL calculate and display: the number of months deferred (collected from the borrower, 2 or 3), the total additional interest accrued across all deferred months, the new payoff date, and the applicable fee (default $25 per deferred month). IF the borrower indicated they have automatic payments set up, THE system SHALL display the fee as waived and SHALL note that fee waiver eligibility may also depend on other factors their institution defines.

4.3 WHEN Refinance is surfaced as an option, THE system SHALL display an estimated new monthly payment based on the current remaining balance at the same interest rate extended by 12 months, clearly labeled as an estimate pending a new credit review.

4.4 WHERE the loan type is auto AND Cash-Out Refinance is eligible, THE system SHALL calculate and display the estimated available equity (current vehicle value minus remaining balance) and an estimated new monthly payment, clearly labeled as an estimate pending underwriting.

4.5 WHEN Hardship Program is surfaced, THE system SHALL display no calculated figures, as terms are determined by a loan officer during review.

4.6 THE system SHALL display all monetary values in USD format and all dates as human-readable month and year (e.g., "March 2028").

---

### Requirement 5: LLM-Generated Recommendation Narrative

**User Story:** As a borrower who may not be familiar with financial terminology, I want each recommendation explained in plain language so I understand what I'm choosing and why it's being suggested.

#### Acceptance Criteria

5.1 WHEN the Eligibility Engine produces results, THE system SHALL send a structured prompt to the Groq API containing: the ranked list of eligible options, the calculated financial impact for each, the borrower's loan details, the borrower's indicated payment difficulty horizon, and whether the borrower has other loans of concern.

5.2 THE system SHALL display a loading state while awaiting the Groq API response, with messaging that sets the borrower's expectation (e.g., "Reviewing your options…").

5.3 WHEN the Groq API responds, THE system SHALL display the generated narrative alongside each ranked option, explaining in plain language what the option means, why it is ranked where it is, and what the borrower should expect next if they choose it.

5.4 IF the Groq API call fails or times out after 10 seconds, THEN THE system SHALL display the ranked options and calculated financial impacts without a narrative, and SHALL show a non-blocking notice that the plain-language summary is unavailable.

5.5 THE system SHALL never display raw API error messages to the borrower. All error states SHALL use plain, non-technical language.

---

### Requirement 6: Progressive Disclosure of Eligibility Questions

**User Story:** As a borrower, I want to answer only the questions that are relevant to the options I'm actually interested in, so the process feels simple and not overwhelming.

#### Acceptance Criteria

6.1 WHEN the borrower views the results screen and selects a specific option to learn more, THE system SHALL check whether all eligibility inputs for that option have been collected.

6.2 IF an eligibility input required for the selected option has not yet been collected (e.g., skip-a-pay usage count), THEN THE system SHALL present that question inline before displaying the full detail view for that option.

6.3 WHEN the borrower answers a progressive disclosure question, THE system SHALL re-evaluate eligibility for the affected option and update the results accordingly without resetting the full questionnaire.

6.4 THE system SHALL not ask the borrower the same question twice. Once an eligibility input is collected, it SHALL be retained for the remainder of the session.

---

### Requirement 7: Option Selection and Request Submission

**User Story:** As a borrower, I want to select a relief option and submit a request within the application so I feel like I've taken a concrete step toward resolving my situation.

#### Acceptance Criteria

7.1 WHEN the borrower selects an option from the results screen, THE system SHALL present a confirmation view summarizing the selected option, the calculated financial impact, and what happens next.

7.2 WHEN the borrower confirms their selection, THE system SHALL collect their name, preferred contact method (phone or email), and contact details on a short form.

7.3 WHEN the borrower submits the request form, IF any required field is missing or the contact details are in an invalid format, THEN THE system SHALL display an inline validation error and SHALL NOT submit the form.

7.4 WHEN the borrower submits a valid request form, THE system SHALL display a confirmation screen that acknowledges receipt, states the selected option, and provides a realistic expectation of next steps (e.g., "A representative will contact you within 1–2 business days").

7.5 WHEN the selected option is Hardship Program, Refinance, or Cash-Out Refinance, THE system SHALL note on the confirmation screen that these options require a conversation with a loan officer and may involve additional steps.

7.6 THE system SHALL persist submitted request data to browser localStorage as a JSON structure keyed by submission timestamp. THE system SHALL provide a "Pending Requests" view accessible from the application that lists all submitted requests with their selected option, submission date, and status (default: "Pending"). This data SHALL survive page reloads within the same browser.

---

### Requirement 9: Content and Tone Standards

**User Story:** As a borrower in a stressful financial situation, I want all communication from the application to feel supportive and human, not bureaucratic or alarming, so I feel helped rather than judged.

#### Acceptance Criteria

9.1 THE system SHALL use empathetic, plain-language, non-judgmental, and action-oriented copy throughout all static UI text, error messages, loading states, and confirmation screens.

9.2 THE system SHALL structure all Groq API prompts to instruct the LLM to adopt a tone that is comforting, sincere, and direct — acknowledging the borrower's situation before presenting options, avoiding financial jargon, and focusing on what the borrower can do rather than what has gone wrong.

9.3 THE system SHALL never use language that implies fault, failure, or judgment toward the borrower in any copy or generated narrative.

9.4 THE system SHALL use second-person ("you", "your loan") throughout all copy to maintain a direct, personal tone.

9.5 IF the borrower is already past due, THE system SHALL use copy that acknowledges the difficulty of the situation without compounding anxiety, and SHALL frame the Hardship Program as a positive path forward rather than a last resort.

---

### Requirement 10: UX Simplicity

**User Story:** As a borrower who is already stressed, I want the application to feel effortless to use so the tool helps rather than adds to my frustration.

#### Acceptance Criteria

10.1 THE system SHALL present no more than one primary question per screen throughout the questionnaire flow.

10.2 THE system SHALL display a brief, plain-language explanation of why each question is being asked, so the borrower understands the purpose of the information they are providing.

10.3 THE system SHALL use smart input types appropriate to each question (e.g., numeric keyboard for dollar amounts, toggle for yes/no questions, segmented selector for multiple-choice options) to minimize typing effort.

10.4 THE system SHALL always show the borrower how many steps remain in the current flow via the progress indicator required in 1.4, so they can anticipate the effort required.

10.5 THE system SHALL allow the borrower to restart the entire flow from any screen via a clearly labeled control, without requiring a page reload.

---

### Requirement 8: Accessibility and Responsive Design

**User Story:** As a borrower on any device, I want the application to work correctly on my phone or desktop and be usable regardless of how I navigate.

#### Acceptance Criteria

8.1 THE system SHALL render correctly and be fully usable on viewport widths from 375px (mobile) to 1440px (desktop).

8.2 THE system SHALL use sufficient color contrast ratios for all text elements, meeting WCAG 2.1 AA standards (minimum 4.5:1 for normal text).

8.3 THE system SHALL ensure all interactive elements (buttons, inputs, links) are keyboard navigable and have visible focus indicators.

8.4 THE system SHALL associate all form inputs with descriptive labels accessible to screen readers.

8.5 WHILE a Groq API call is in progress, THE system SHALL display a loading indicator that is announced to screen readers via an ARIA live region.
