import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppProvider, useAppDispatch, useAppState } from '../context/AppContext';
import { OptionDetailPage } from './OptionDetailPage';
import type { LoanContext, RankedOption, SituationContext } from '../types';

const loan: LoanContext = {
  loanType: 'personal',
  balance: 15000,
  annualRate: 0.069,
  monthlyPayment: 350,
  remainingPayments: 48,
  originalTermMonths: 60,
  hasAutopay: false,
};

const situation: SituationContext = {
  isCurrentOnPayments: true,
  skipPayUsedCount: 0,
  paymentsAtRisk: 'two-to-three',
  hasOtherLoans: false,
};

const deferralOption: RankedOption = {
  type: 'deferral',
  rank: 1,
  impact: {
    type: 'deferral',
    additionalInterest: 172.5,
    fee: 25,
    newPayoffDate: new Date(2028, 5, 1),
    termExtensionMonths: 2,
  },
  showLimitedReachCallout: false,
  isFeeWaived: false,
};

function Seed({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    dispatch({ type: 'SET_LOAN_CONTEXT', payload: loan });
    dispatch({ type: 'SET_SITUATION_CONTEXT', payload: situation });
    dispatch({ type: 'SET_ELIGIBLE_OPTIONS', payload: [deferralOption] });
    setReady(true);
  }, [dispatch]);
  return ready ? <>{children}</> : null;
}

function StateProbe() {
  const s = useAppState();
  return (
    <output data-testid="probe">
      {JSON.stringify({ months: s.situation?.deferralMonths, loan: !!s.loan, count: s.eligibleOptions?.length })}
    </output>
  );
}

function renderDetail() {
  return render(
    <AppProvider>
      <Seed>
        <MemoryRouter initialEntries={['/results/deferral']}>
          <Routes>
            <Route path="/results/:optionType" element={<OptionDetailPage />} />
          </Routes>
        </MemoryRouter>
        <StateProbe />
      </Seed>
    </AppProvider>,
  );
}

describe('OptionDetailPage progressive disclosure', () => {
  afterEach(cleanup);

  it('asks how many months for deferral before showing details', () => {
    renderDetail();
    expect(screen.getByText(/how many months would you like to defer/i)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '2 months' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '3 months' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Choose this option' })).not.toBeInTheDocument();
    expect(screen.queryByTestId('impact-badge')).not.toBeInTheDocument();
  });

  it('shows the detail view after answering and keeps the rest of the state', async () => {
    const user = userEvent.setup();
    renderDetail();
    await user.click(screen.getByRole('radio', { name: '3 months' }));
    await user.click(screen.getByRole('button', { name: /see my deferral details/i }));

    expect(screen.getByRole('button', { name: 'Choose this option' })).toBeInTheDocument();
    expect(screen.getByText(/Showing a 3-month deferral/)).toBeInTheDocument();
    expect(screen.queryByText(/how many months would you like to defer/i)).not.toBeInTheDocument();

    // Questionnaire data is preserved, not reset.
    const probe = JSON.parse(screen.getByTestId('probe').textContent ?? '{}');
    expect(probe.months).toBe(3);
    expect(probe.loan).toBe(true);
  });
});
