import { Link } from 'react-router-dom';

export function NavBar() {
  return (
    <nav aria-label="Main" className="bg-white border-b border-slate-200">
      <div className="mx-auto flex max-w-3xl items-center flex-wrap justify-between gap-x-4 gap-y-1 px-4 py-3 sm:px-6">
        <Link to="/" className="rounded text-lg font-semibold text-teal-800 hover:text-teal-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">
          Payment Assist
        </Link>
        <Link to="/pending" className="rounded text-sm font-medium text-slate-700 underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2">
          My Requests
        </Link>
      </div>
    </nav>
  );
}

export default NavBar;