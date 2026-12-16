import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from '../context/AppContext';
import { QuestionnairePage } from './QuestionnairePage';

function setup() {
  const user = userEvent.setup();
  render(
    <AppProvider>
      <MemoryRouter initialEntries={['/questionnaire']}>
        <Routes>
          <Route path="/questionnaire" element={<QuestionnairePage />} />
          <Route path="/results" element={<div>RESULTS ROUTE</div>} />
        </Routes>
      </MemoryRouter>
    </AppProvider>,
  );
  return user;
}

const progress = () => screen.getByRole('progressbar').getAttribute('aria-valuenow');
const next = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole('button', { name: 'Continue' }));

async function chooseLoanType(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(screen.getByLabelText(label));
  await next(user);
}

async function fillLoanDetails(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Current loan balance'), '10000');
  await user.type(screen.getByLabelText('Interest rate (APR)'), '6.9');
  await user.type(screen.getByLabelText('Monthly payment'), '300');
  await user.type(screen.getByLabelText('Payments left'), '36');
  await user.type(screen.getByLabelText('Original loan length (months)'), '60');
  await user.click(screen.getByLabelText('Yes'));
  await next(user);
}

afterEach(cleanup);

describe('QuestionnairePage smoke tests', () => {
  it('advances from loan type to loan details and increments progress', async () => {
    const user = setup();
    expect(screen.getByRole('heading', { name: 'What kind of loan is this?' })).toBeTruthy();
    expect(progress()).toBe('1');

    await chooseLoanType(user, 'Personal loan');

    expect(await screen.findByRole('heading', { name: 'Tell us about your loan' })).toBeTruthy();
    expect(progress()).toBe('2');
  });

  it('shows the vehicle value step only for auto loans', async () => {
    // Auto run
    const user = setup();
    await chooseLoanType(user, 'Auto loan');
    await fillLoanDetails(user);
    expect(await screen.findByLabelText('Estimated vehicle value')).toBeTruthy();
  });

  it('skips the vehicle value step for personal loans', async () => {
    const user = setup();
    await chooseLoanType(user, 'Personal loan');
    await fillLoanDetails(user);
    expect(
      await screen.findByRole('heading', { name: 'Where are your payments right now?' }),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Estimated vehicle value')).toBeNull();
  });

  it('keeps entered values when navigating back', async () => {
    const user = setup();
    await chooseLoanType(user, 'Personal loan');
    await fillLoanDetails(user);
    await screen.findByRole('heading', { name: 'Where are your payments right now?' });
    await user.click(screen.getByRole('button', { name: /Back/ }));
    const balance = (await screen.findByLabelText('Current loan balance')) as HTMLInputElement;
    expect(balance.value).toBe('10000');
    expect((screen.getByLabelText('Interest rate (APR)') as HTMLInputElement).value).toBe('6.9');

    // And back once more to the loan type, selection retained.
    await user.click(screen.getByRole('button', { name: /Back/ }));
    expect((await screen.findByLabelText('Personal loan') as HTMLInputElement).checked).toBe(true);
  });

  it('blocks advancing with invalid loan details and shows an alert', async () => {
    const user = setup();
    await chooseLoanType(user, 'Personal loan');
    await next(user);

    expect(screen.getByRole('heading', { name: 'Tell us about your loan' })).toBeTruthy();
    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(progress()).toBe('2');
  });

  it('catches an implausible loan (payment > balance) on the loan details step, not at the end', async () => {
    const user = setup();
    await chooseLoanType(user, 'Personal loan');
    // $100 balance with a $400 payment — each field valid alone, implausible together.
    await user.type(screen.getByLabelText('Current loan balance'), '100');
    await user.type(screen.getByLabelText('Interest rate (APR)'), '6.9');
    await user.type(screen.getByLabelText('Monthly payment'), '400');
    await user.type(screen.getByLabelText('Payments left'), '36');
    await user.type(screen.getByLabelText('Original loan length (months)'), '60');
    await user.click(screen.getByLabelText('Yes'));
    await next(user);

    // Still on the loan details step, with the specific cross-field message.
    expect(screen.getByRole('heading', { name: 'Tell us about your loan' })).toBeTruthy();
    expect(screen.getByText(/can.t be more than your remaining balance/i)).toBeInTheDocument();
    expect(progress()).toBe('2');
  });
});
