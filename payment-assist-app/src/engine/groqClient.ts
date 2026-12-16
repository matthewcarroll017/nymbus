import type {
  AppState,
  NarrativeResult,
  OptionType,
  RankedOption,
} from '../types';
import {
  formatCurrency,
  formatImpactSummary,
  formatMonthYear,
  formatOptionName,
} from '../utils/formatting';

// Groq periodically retires models. If narratives stop generating, verify this
// identifier against https://console.groq.com/docs/models and update it here.
// Note: `openai/gpt-oss-20b` is an open-source model HOSTED BY GROQ — it still
// uses the Groq endpoint and the same VITE_GROQ_API_KEY (no OpenAI account needed).
const GROQ_MODEL = 'openai/gpt-oss-20b';

// gpt-oss models spend tokens on an internal reasoning pass BEFORE the visible
// content. With several options to describe, a low cap can let reasoning consume
// the budget and leave `content` truncated or empty. Keep this generous.
const GROQ_MAX_TOKENS = 1500;

function feeText(opt: RankedOption): string {
  if (opt.isFeeWaived) return 'Waived';
  const fee = 'fee' in opt.impact ? opt.impact.fee : 0;
  return formatCurrency(fee);
}

/**
 * Concrete, personalized figures for an option, derived from this borrower's
 * calculated impact. These are fed to the LLM so the narrative can cite real
 * numbers (e.g. the exact added interest or the new payoff month) instead of
 * generic descriptions.
 */
function keyFigures(opt: RankedOption): string[] {
  const impact = opt.impact;
  switch (impact.type) {
    case 'skip-a-pay':
    case 'deferral':
      return [
        `Added interest for this borrower: ${formatCurrency(impact.additionalInterest)}`,
        `New estimated payoff: ${formatMonthYear(impact.newPayoffDate)}`,
        `Extends the loan by ${impact.termExtensionMonths} month${impact.termExtensionMonths === 1 ? '' : 's'}`,
      ];
    case 'refinance':
      return [`Estimated new monthly payment: ${formatCurrency(impact.estimatedNewPayment)} (estimate, pending credit review)`];
    case 'cash-out-refi':
      return [
        `Estimated equity this borrower could access: ${formatCurrency(impact.availableEquity)}`,
        `Estimated new monthly payment: ${formatCurrency(impact.estimatedNewPayment)} (estimate, pending underwriting)`,
      ];
    case 'hardship':
      return ['No fixed figures — terms are set by a loan officer during review'];
  }
}

/** Builds the structured prompt sent to the Groq API. */
export function buildPrompt(state: AppState): string {
  const loan = state.loan;
  const situation = state.situation;
  const options = state.eligibleOptions ?? [];

  const optionLines = options
    .map((opt, i) => {
      // Clarify each option's defining trait so the model never conflates them.
      // Most importantly: Payment Deferral postpones MULTIPLE payments (2-3 months),
      // which is different from Skip-a-Pay postponing a SINGLE payment (1 month).
      let distinguisher = '';
      if (opt.type === 'deferral' && 'termExtensionMonths' in opt.impact) {
        distinguisher = `   - This postpones ${opt.impact.termExtensionMonths} monthly payments (a multi-month pause), not just one. Describe it as covering ${opt.impact.termExtensionMonths} months.\n`;
      } else if (opt.type === 'skip-a-pay') {
        distinguisher = '   - This postpones exactly one monthly payment.\n';
      } else if (opt.type === 'cash-out-refi') {
        distinguisher =
          '   - This refinances the existing VEHICLE loan and returns built-up vehicle equity as cash. Reference the equity and estimated payment figures above. Never describe this as home equity or a mortgage.\n';
      }
      const figures = keyFigures(opt).map((f) => `   - ${f}\n`).join('');
      return `
${i + 1}. ${formatOptionName(opt.type)}
   - ${formatImpactSummary(opt.impact)}
   - Fee: ${feeText(opt)}
${figures}${distinguisher}${opt.showLimitedReachCallout ? '   - Note: This option only addresses one payment.\n' : ''}`;
    })
    .join('');

  const multiPaymentNote =
    situation && situation.paymentsAtRisk !== 'one'
      ? '\nNote that the borrower expects to have difficulty with multiple payments. The narrative should reflect this reality honestly.'
      : '';

  // List the exact header names we expect back, so the model uses them verbatim.
  const headerList = options.map((opt) => `## ${formatOptionName(opt.type)}`).join('\n');

  const loanTypeLabel = loan?.loanType === 'auto' ? 'auto (vehicle) loan' : 'personal loan';

  return `
You are a support specialist writing on behalf of the borrower's own financial institution (their bank or credit union). You are speaking for the lender, so be accurate and responsible: describe only the options presented below, never promise approval or specific terms, label estimates as estimates, and stay within fair-lending and consumer-protection norms (no misleading claims, no guarantees, no pressure). Your tone should be warm, sincere, direct, and free of financial jargon. Never imply fault or judgment. Use "you" and "your loan" throughout.

IMPORTANT: This borrower has an ${loanTypeLabel}. Every option refers to THIS ${loanTypeLabel} — do not describe it as a mortgage or home loan, and for cash-out refinance the equity is in the borrower's VEHICLE, never a home.

Borrower context:
- Loan type: ${loan?.loanType}
- Remaining balance: ${loan ? formatCurrency(loan.balance) : 'unknown'}
- Monthly payment: ${loan ? formatCurrency(loan.monthlyPayment) : 'unknown'}
- Payments at risk: ${situation?.paymentsAtRisk}
- Has other loans of concern: ${situation?.hasOtherLoans}
- Currently on time with payments: ${situation?.isCurrentOnPayments}

Recommended options (in ranked order):
${optionLines}
Respond with one labeled section per option. Use these exact headers, each on its own line, with nothing else on the header line:
${headerList}

Write a section for EVERY header listed above, including the last one — do not skip or merge any option. Under each header, write exactly 1-2 sentences explaining what that option means in plain language and why it's being suggested for this borrower's situation. Weave in at least one of that option's specific figures from the list above (for example its exact added interest, new payoff month, estimated payment, or available equity) so the summary reflects THIS borrower's numbers, not generic advice. State dollar and date figures exactly as given. Do not restate what they should expect next, because that is shown separately in the interface. Keep each section tight; a borrower who is stressed will skim, not read, so every sentence must earn its place.

Do NOT add a tip about changing the due date inside the per-option sections; that is handled separately.

If the borrower has other loans of concern, acknowledge their broader situation briefly and naturally in the first section only. Do not suggest they restart this tool.

If the borrower is already past due, lead with empathy in the first section before presenting options.${multiPaymentNote}
`.trim();
}

/** Normalizes a header or option name for tolerant matching. */
function normalizeHeader(s: string): string {
  return s
    .toLowerCase()
    .replace(/[*_`#]/g, '') // strip markdown emphasis / stray hashes
    .replace(/^\s*\d+[.)]\s*/, '') // strip leading list numbering like "1." or "2)"
    .replace(/[^a-z0-9]+/g, ' ') // collapse punctuation (hyphens, parens) to spaces
    .trim();
}

/**
 * Splits a "## Option Name" formatted response into a map keyed by option type.
 *
 * Matching is tolerant: the model sometimes decorates the header (e.g.
 * "## 1. Skip-a-Pay", "## **Skip-a-Pay**", "## Skip-a-Pay (Recommended)").
 * We normalize both sides and match when the header contains the option name,
 * so these variations still resolve. Options without a matching section are
 * simply absent from the result (partial success, not an all-or-nothing failure).
 */
export function parseNarrativeSections(
  text: string,
  eligibleOptions: RankedOption[],
): Partial<Record<OptionType, string>> {
  const result: Partial<Record<OptionType, string>> = {};
  const sections = text.split(/^#{1,3}\s+/m).slice(1); // drop preamble before first header
  for (const section of sections) {
    const [headerLine, ...rest] = section.split('\n');
    const header = normalizeHeader(headerLine);
    const match = eligibleOptions.find((opt) => {
      const name = normalizeHeader(formatOptionName(opt.type));
      return header === name || header.includes(name);
    });
    if (match && !result[match.type]) {
      result[match.type] = rest.join('\n').trim();
    }
  }
  return result;
}

export async function fetchNarrative(
  prompt: string,
  eligibleOptions: RankedOption[],
  signal: AbortSignal,
): Promise<NarrativeResult> {
  if (!import.meta.env.VITE_GROQ_API_KEY) {
    console.warn(
      'VITE_GROQ_API_KEY is not set. Narrative generation is unavailable.',
    );
    return { narratives: {}, status: 'error' };
  }
  try {
    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${import.meta.env.VITE_GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [{ role: 'user', content: prompt }],
          max_tokens: GROQ_MAX_TOKENS,
          temperature: 0.4,
        }),
        signal,
      },
    );
    if (!response.ok) throw new Error('API error');
    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Unexpected response shape');
    }
    return {
      narratives: parseNarrativeSections(content, eligibleOptions),
      status: 'success',
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      // Unmount or timeout: not surfaced as an error message
      return { narratives: {}, status: 'error' };
    }
    return { narratives: {}, status: 'error' };
  }
}