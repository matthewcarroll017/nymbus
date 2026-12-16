import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildPrompt, fetchNarrative } from './groqClient';
import type { AppState, RankedOption } from '../types';

const options: RankedOption[] = [
  {
    type: 'skip-a-pay',
    rank: 1,
    impact: {
      type: 'skip-a-pay',
      additionalInterest: 20,
      fee: 25,
      newPayoffDate: new Date('2027-01-01'),
      termExtensionMonths: 1,
    },
    showLimitedReachCallout: true,
    isFeeWaived: false,
  },
  {
    type: 'deferral',
    rank: 2,
    impact: {
      type: 'deferral',
      additionalInterest: 40,
      fee: 25,
      newPayoffDate: new Date('2027-02-01'),
      termExtensionMonths: 2,
    },
    showLimitedReachCallout: false,
    isFeeWaived: true,
  },
];

function mockFetchJson(body: unknown, init: { ok?: boolean; status?: number } = {}) {
  const fn = vi.fn().mockResolvedValue({
    ok: init.ok ?? true,
    status: init.status ?? 200,
    json: async () => body,
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

const content = (text: string) => ({ choices: [{ message: { content: text } }] });

describe('fetchNarrative', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GROQ_API_KEY', 'test-key');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('returns narratives for multiple sections', async () => {
    const fn = mockFetchJson(
      content('## Skip-a-Pay\nText A.\n## Payment Deferral\nText B.'),
    );
    const result = await fetchNarrative('p', options, new AbortController().signal);
    expect(result.status).toBe('success');
    expect(result.narratives['skip-a-pay']).toBe('Text A.');
    expect(result.narratives['deferral']).toBe('Text B.');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('returns partial narratives when a section is missing', async () => {
    mockFetchJson(content('## Skip-a-Pay\nText A.'));
    const result = await fetchNarrative('p', options, new AbortController().signal);
    expect(result.status).toBe('success');
    expect(result.narratives['skip-a-pay']).toBe('Text A.');
    expect(result.narratives).not.toHaveProperty('deferral');
  });

  it('returns error on non-OK response', async () => {
    mockFetchJson({}, { ok: false, status: 500 });
    const result = await fetchNarrative('p', options, new AbortController().signal);
    expect(result).toEqual({ narratives: {}, status: 'error' });
  });

  it.each([[{}], [{ choices: [] }], [null]])(
    'returns error on malformed body %j',
    async (body) => {
      mockFetchJson(body);
      const result = await fetchNarrative('p', options, new AbortController().signal);
      expect(result).toEqual({ narratives: {}, status: 'error' });
    },
  );

  it('returns error when fetch rejects with AbortError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')),
    );
    const controller = new AbortController();
    controller.abort();
    const result = await fetchNarrative('p', options, controller.signal);
    expect(result).toEqual({ narratives: {}, status: 'error' });
  });

  it('returns error without throwing on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('secret detail')));
    const result = await fetchNarrative('p', options, new AbortController().signal);
    expect(result).toEqual({ narratives: {}, status: 'error' });
  });

  it('returns error and does not call fetch when API key is missing', async () => {
    vi.stubEnv('VITE_GROQ_API_KEY', '');
    const fn = mockFetchJson(content('## Skip-a-Pay\nText A.'));
    const result = await fetchNarrative('p', options, new AbortController().signal);
    expect(result).toEqual({ narratives: {}, status: 'error' });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe('buildPrompt', () => {
  const state: AppState = {
    loan: {
      loanType: 'auto',
      balance: 15000,
      annualRate: 0.069,
      monthlyPayment: 350,
      remainingPayments: 48,
      originalTermMonths: 60,
      hasAutopay: false,
      vehicleValue: 20000,
    },
    situation: {
      isCurrentOnPayments: true,
      skipPayUsedCount: 0,
      paymentsAtRisk: 'one',
      hasOtherLoans: false,
    },
    eligibleOptions: options,
    groqNarrative: null,
    groqStatus: 'idle',
    selectedOption: null,
    submittedRequests: [],
  };

  it('includes tone, section format, and sentence cap instructions', () => {
    const prompt = buildPrompt(state);
    expect(prompt).toContain('"you" and "your loan"');
    expect(prompt).toContain('one labeled section per option');
    expect(prompt).toContain('## Skip-a-Pay');
    expect(prompt).toContain('exactly 1-2 sentences');
    expect(prompt).toContain('Skip-a-Pay');
    expect(prompt).toContain('Payment Deferral');
  });

  it('does not suggest restarting the tool', () => {
    const prompt = buildPrompt(state);
    // The only mention of "restart" is the instruction NOT to suggest it.
    const stripped = prompt.replace('Do not suggest they restart this tool.', '');
    expect(stripped.toLowerCase()).not.toContain('restart');
  });
});

import { parseNarrativeSections } from './groqClient';

describe('parseNarrativeSections (tolerant header matching)', () => {
  const twoOptions: RankedOption[] = [
    {
      type: 'skip-a-pay',
      rank: 1,
      impact: {
        type: 'skip-a-pay',
        additionalInterest: 20,
        fee: 25,
        newPayoffDate: new Date('2027-01-01'),
        termExtensionMonths: 1,
      },
      showLimitedReachCallout: false,
      isFeeWaived: false,
    },
    {
      type: 'deferral',
      rank: 2,
      impact: {
        type: 'deferral',
        additionalInterest: 40,
        fee: 50,
        newPayoffDate: new Date('2027-03-01'),
        termExtensionMonths: 2,
      },
      showLimitedReachCallout: false,
      isFeeWaived: false,
    },
  ];

  it('matches clean exact headers', () => {
    const text = '## Skip-a-Pay\nText A.\n## Payment Deferral\nText B.';
    const r = parseNarrativeSections(text, twoOptions);
    expect(r['skip-a-pay']).toBe('Text A.');
    expect(r['deferral']).toBe('Text B.');
  });

  it('matches headers with trailing hard-break spaces', () => {
    const text = '## Skip-a-Pay  \nText A.\n## Payment Deferral  \nText B.';
    const r = parseNarrativeSections(text, twoOptions);
    expect(r['skip-a-pay']).toBe('Text A.');
    expect(r['deferral']).toBe('Text B.');
  });

  it('matches numbered headers like "## 1. Skip-a-Pay"', () => {
    const text = '## 1. Skip-a-Pay\nText A.\n## 2. Payment Deferral\nText B.';
    const r = parseNarrativeSections(text, twoOptions);
    expect(r['skip-a-pay']).toBe('Text A.');
    expect(r['deferral']).toBe('Text B.');
  });

  it('matches decorated headers (bold, parenthetical)', () => {
    const text = '## **Skip-a-Pay** (Recommended)\nText A.\n## Payment Deferral â€” 2 months\nText B.';
    const r = parseNarrativeSections(text, twoOptions);
    expect(r['skip-a-pay']).toBe('Text A.');
    expect(r['deferral']).toBe('Text B.');
  });

  it('omits options with no matching section (partial success)', () => {
    const text = '## Skip-a-Pay\nOnly this one.';
    const r = parseNarrativeSections(text, twoOptions);
    expect(r['skip-a-pay']).toBe('Only this one.');
    expect(r['deferral']).toBeUndefined();
  });
});
