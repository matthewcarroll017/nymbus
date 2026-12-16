import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { AppProvider, useAppDispatch } from '../../context/AppContext';
import { RequireState } from './RequireState';
import type { AppState } from '../../types';

// Seeds state first, then renders children so the guard sees the seeded value.
function Seed({ selected, children }: { selected: boolean; children: ReactNode }) {
  const dispatch = useAppDispatch();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (selected) dispatch({ type: 'SET_SELECTED_OPTION', payload: 'hardship' });
    setReady(true);
  }, [selected, dispatch]);
  return ready ? <>{children}</> : null;
}

function renderGuarded(
  path: string,
  field: keyof AppState,
  selected = false,
) {
  return render(
    <AppProvider>
      <Seed selected={selected}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/" element={<div>Welcome page</div>} />
            <Route
              path={path}
              element={
                <RequireState field={field}>
                  <div>Protected content</div>
                </RequireState>
              }
            />
          </Routes>
        </MemoryRouter>
      </Seed>
    </AppProvider>,
  );
}

describe('RequireState', () => {
  afterEach(cleanup);

  it.each([
    ['/results', 'eligibleOptions'],
    ['/submit', 'selectedOption'],
    ['/confirmation', 'selectedOption'],
  ] as const)('redirects %s to / when %s is null', async (path, field) => {
    await act(async () => {
      renderGuarded(path, field);
    });
    expect(screen.queryByText('Protected content')).toBeNull();
    expect(screen.getByText('Welcome page')).toBeInTheDocument();
  });

  it('renders children when the field is non-null', async () => {
    await act(async () => {
      renderGuarded('/submit', 'selectedOption', true);
    });
    expect(screen.getByText('Protected content')).toBeInTheDocument();
    expect(screen.queryByText('Welcome page')).toBeNull();
  });
});
