import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { PendingRequestsPage } from './PendingRequestsPage';
import { saveRequest } from '../utils/localStorage';
import type { SubmittedRequest } from '../types';

const older: SubmittedRequest = {
  id: 'a',
  submittedAt: '2024-01-10T12:00:00.000Z',
  selectedOption: 'skip-a-pay',
  loanType: 'auto',
  borrowerName: 'Jane Doe',
  contactMethod: 'email',
  contactDetails: 'jane@example.com',
  status: 'Pending',
};

const newer: SubmittedRequest = {
  ...older,
  id: 'b',
  submittedAt: '2024-03-15T12:00:00.000Z',
  selectedOption: 'deferral',
  loanType: 'personal',
};

function renderPage() {
  return render(
    <AppProvider>
      <MemoryRouter>
        <PendingRequestsPage />
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('PendingRequestsPage persistence', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('shows saved requests on a fresh render, newest first, with Pending status', () => {
    saveRequest(older);
    saveRequest(newer);
    renderPage();

    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Payment Deferral', 'Skip-a-Pay']);
    expect(screen.getAllByText('Status: Pending')).toHaveLength(2);
  });

  it('shows the empty state when nothing is stored', () => {
    renderPage();
    expect(screen.getByText(/haven.t submitted any requests yet/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.queryByText(/Status:/)).not.toBeInTheDocument();
  });
});
