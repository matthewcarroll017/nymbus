import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppProvider, useAppDispatch } from '../context/AppContext';
import { ResultsPage } from './ResultsPage';
import { fetchNarrative } from '../engine/groqClient';
import type { RankedOption, SituationContext } from '../types';

vi.mock('../engine/groqClient', () => ({
  buildPrompt: vi.fn(() => ''),
  fetchNarrative: vi.fn(),
}));

const mockFetch = vi.mocked(fetchNarrative);

const situation: SituationContext = {
  isCurrentOnPayments: true,
  skipPayUsedCount: 0,
  paymentsAtRisk: 'one',
  hasOtherLoans: false,
};

const options: RankedOption[] = [
  {
    type: 'skip-a-pay',
    rank: 1,
    impact: {
      type: 'skip-a-pay',
      additionalInterest: 86.25,
      fee: 25,
      newPayoffDate: new Date(2028, 2, 1),
      termExtensionMonths: 1,
    },
    showLimitedReachCallout: true,
    isFeeWaived: false,
  },
  {
    type: 'refinance',
    rank: 2,
    impact: { type: 'refinance', estimatedNewPayment: 310, isEstimate: true },
    showLimitedReachCallout: false,
    isFeeWaived: false,
  },
  {
    type: 'hardship',
    rank: 3,
    impact: { type: 'hardship' },
    showLimitedReachCallout: false,
    isFeeWaived: false,
  },
];

function Seed({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    dispatch({ type: 'SET_SITUATION_CONTEXT', payload: situation });
    dispatch({ type: 'SET_ELIGIBLE_OPTIONS', payload: options });
    setReady(true);
  }, [dispatch]);
  return ready ? <>{children}</> : null;
}

function renderResults() {
  return render(
    <AppProvider>
      <Seed>
        <MemoryRouter>
          <ResultsPage />
        </MemoryRouter>
      </Seed>
    </AppProvider>,
  );
}

describe('ResultsPage', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });
  afterEach(cleanup);

  it('renders a card for each eligible option', async () => {
    mockFetch.mockResolvedValue({ narratives: {}, status: 'success' });
    renderResults();
    expect(await screen.findByTestId('option-card-skip-a-pay')).toBeInTheDocument();
    expect(screen.getByTestId('option-card-refinance')).toBeInTheDocument();
    expect(screen.getByTestId('option-card-hardship')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Skip-a-Pay' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Refinance' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hardship Program' })).toBeInTheDocument();
  });

  it('shows the loading state while narratives are pending', async () => {
    mockFetch.mockReturnValue(new Promise(() => {}));
    renderResults();
    // Page-level live-region message (small inline line, not a big banner).
    expect(
      await screen.findByText(/Adding a plain-language summary to each option/i),
    ).toBeInTheDocument();
    // Per-card narrative placeholders appear where the copy will land.
    expect(screen.getAllByTestId('narrative-loading').length).toBeGreaterThan(0);
    // Options are still visible while loading.
    expect(screen.getByTestId('option-card-skip-a-pay')).toBeInTheDocument();
  });

  it('shows a non-blocking notice on error while keeping impacts visible', async () => {
    mockFetch.mockResolvedValue({ narratives: {}, status: 'error' });
    renderResults();
    expect(
      await screen.findByText(/couldn't load the plain-language summaries/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Adding a plain-language summary to each option/i),
    ).not.toBeInTheDocument();
    expect(screen.getAllByTestId('impact-badge')).toHaveLength(3);
    expect(screen.getByText(/\$310\.00\/month/)).toBeInTheDocument();
    // No raw error text leaks.
    expect(screen.queryByText(/TypeError|AbortError|undefined|Failed to fetch|\b4\d\d\b|\b5\d\d\b/)).not.toBeInTheDocument();
  });
});
