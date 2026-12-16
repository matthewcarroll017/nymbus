import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppProvider, useAppDispatch } from '../context/AppContext';
import { SubmitPage } from './SubmitPage';
import { loadRequests, STORAGE_KEY } from '../utils/localStorage';
import type { LoanContext, RankedOption } from '../types';

const loan: LoanContext = {
  loanType: 'personal',
  balance: 15000,
  annualRate: 0.069,
  monthlyPayment: 350,
  remainingPayments: 48,
  originalTermMonths: 60,
  hasAutopay: false,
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
    dispatch({ type: 'SET_ELIGIBLE_OPTIONS', payload: [deferralOption] });
    dispatch({ type: 'SET_SELECTED_OPTION', payload: 'deferral' });
    setReady(true);
  }, [dispatch]);
  return ready ? <>{children}</> : null;
}

function renderSubmit() {
  return render(
    <AppProvider>
      <Seed>
        <MemoryRouter initialEntries={['/submit']}>
          <Routes>
            <Route path="/submit" element={<SubmitPage />} />
            <Route path="/confirmation" element={<p>CONFIRMATION ROUTE</p>} />
          </Routes>
        </MemoryRouter>
      </Seed>
    </AppProvider>,
  );
}

describe('SubmitPage submission and persistence', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('shows the selected option summary', () => {
    renderSubmit();
    expect(screen.getByText(/Your selected option: Payment Deferral/)).toBeInTheDocument();
  });

  it('blocks submission when the email is invalid', async () => {
    const user = userEvent.setup();
    renderSubmit();
    await user.type(screen.getByLabelText('Your full name'), 'Jane Doe');
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    await user.type(screen.getByLabelText('Your email address'), 'notanemail');
    await user.click(screen.getByRole('button', { name: 'Send my request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/email address/i);
    expect(screen.queryByText('CONFIRMATION ROUTE')).not.toBeInTheDocument();
    expect(loadRequests()).toEqual([]);
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('blocks submission when the name is missing', async () => {
    const user = userEvent.setup();
    renderSubmit();
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    await user.type(screen.getByLabelText('Your email address'), 'jane@example.com');
    await user.click(screen.getByRole('button', { name: 'Send my request' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/your name/i);
    expect(screen.queryByText('CONFIRMATION ROUTE')).not.toBeInTheDocument();
    expect(loadRequests()).toEqual([]);
  });

  it('persists a valid request and navigates to confirmation', async () => {
    const user = userEvent.setup();
    renderSubmit();
    await user.type(screen.getByLabelText('Your full name'), '  Jane Doe ');
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    await user.type(screen.getByLabelText('Your email address'), 'jane@example.com');
    await user.click(screen.getByRole('button', { name: 'Send my request' }));

    expect(await screen.findByText('CONFIRMATION ROUTE')).toBeInTheDocument();
    const saved = loadRequests();
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      status: 'Pending',
      selectedOption: 'deferral',
      loanType: 'personal',
      borrowerName: 'Jane Doe',
      contactMethod: 'email',
      contactDetails: 'jane@example.com',
    });
    expect(saved[0].id).toBeTruthy();
    expect(Number.isNaN(new Date(saved[0].submittedAt).getTime())).toBe(false);
  });

  it('accepts a 10-digit phone number', async () => {
    const user = userEvent.setup();
    renderSubmit();
    await user.type(screen.getByLabelText('Your full name'), 'Jane Doe');
    await user.click(screen.getByRole('radio', { name: 'Phone' }));
    await user.type(screen.getByLabelText('Your phone number'), '555-123-4567');
    await user.click(screen.getByRole('button', { name: 'Send my request' }));

    expect(await screen.findByText('CONFIRMATION ROUTE')).toBeInTheDocument();
    expect(loadRequests()[0]).toMatchObject({ contactMethod: 'phone' });
  });

  it('still navigates to confirmation when the storage write fails', async () => {
    const user = userEvent.setup();
    renderSubmit();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    await user.type(screen.getByLabelText('Your full name'), 'Jane Doe');
    await user.click(screen.getByRole('radio', { name: 'Email' }));
    await user.type(screen.getByLabelText('Your email address'), 'jane@example.com');
    await user.click(screen.getByRole('button', { name: 'Send my request' }));

    expect(await screen.findByText('CONFIRMATION ROUTE')).toBeInTheDocument();
  });
});
