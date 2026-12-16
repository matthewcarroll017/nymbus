import { createContext, useContext, useReducer } from 'react';
import type { Dispatch, ReactNode } from 'react';
import type { AppAction, AppState } from '../types';

export const initialState: AppState = {
  loan: null,
  situation: null,
  eligibleOptions: null,
  groqNarrative: null,
  groqStatus: 'idle',
  selectedOption: null,
  submittedRequests: [],
};

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_LOAN_CONTEXT':
      return { ...state, loan: action.payload };
    case 'SET_SITUATION_CONTEXT':
      return { ...state, situation: action.payload };
    case 'SET_DEFERRAL_MONTHS':
      if (!state.situation) return state;
      return {
        ...state,
        situation: { ...state.situation, deferralMonths: action.payload },
      };
    case 'SET_ELIGIBLE_OPTIONS':
      return { ...state, eligibleOptions: action.payload };
    case 'SET_GROQ_NARRATIVE':
      return { ...state, groqNarrative: action.payload };
    case 'SET_GROQ_STATUS':
      return { ...state, groqStatus: action.payload };
    case 'SET_SELECTED_OPTION':
      return { ...state, selectedOption: action.payload };
    case 'ADD_SUBMITTED_REQUEST':
      return {
        ...state,
        submittedRequests: [...state.submittedRequests, action.payload],
      };
    case 'RESET':
      return initialState;
    default:
      return state;
  }
}

const AppStateContext = createContext<AppState | undefined>(undefined);
const AppDispatchContext = createContext<Dispatch<AppAction> | undefined>(
  undefined,
);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(appReducer, initialState);
  return (
    <AppStateContext.Provider value={state}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (ctx === undefined) {
    throw new Error('useAppState must be used within an AppProvider');
  }
  return ctx;
}

export function useAppDispatch(): Dispatch<AppAction> {
  const ctx = useContext(AppDispatchContext);
  if (ctx === undefined) {
    throw new Error('useAppDispatch must be used within an AppProvider');
  }
  return ctx;
}
