import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAppState } from '../../context/AppContext';
import type { AppState } from '../../types';

export function RequireState({
  field,
  children,
}: {
  field: keyof AppState;
  children: ReactNode;
}) {
  const state = useAppState();
  if (state[field] === null) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export default RequireState;
