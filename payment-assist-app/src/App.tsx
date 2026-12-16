import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import AppShell from './components/layout/AppShell';
import RequireState from './components/shared/RequireState';
import WelcomePage from './pages/WelcomePage';
import QuestionnairePage from './pages/QuestionnairePage';
import ResultsPage from './pages/ResultsPage';
import OptionDetailPage from './pages/OptionDetailPage';
import SubmitPage from './pages/SubmitPage';
import ConfirmationPage from './pages/ConfirmationPage';
import PendingRequestsPage from './pages/PendingRequestsPage';

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/questionnaire" element={<QuestionnairePage />} />
            <Route
              path="/results"
              element={
                <RequireState field="eligibleOptions">
                  <ResultsPage />
                </RequireState>
              }
            />
            <Route
              path="/results/:optionType"
              element={
                <RequireState field="eligibleOptions">
                  <OptionDetailPage />
                </RequireState>
              }
            />
            <Route
              path="/submit"
              element={
                <RequireState field="selectedOption">
                  <SubmitPage />
                </RequireState>
              }
            />
            <Route
              path="/confirmation"
              element={
                <RequireState field="selectedOption">
                  <ConfirmationPage />
                </RequireState>
              }
            />
            <Route path="/pending" element={<PendingRequestsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;