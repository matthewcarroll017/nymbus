import { Outlet } from 'react-router-dom';
import NavBar from './NavBar';

export function AppShell() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header>
        <NavBar />
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Outlet />
      </main>
    </div>
  );
}

export default AppShell;