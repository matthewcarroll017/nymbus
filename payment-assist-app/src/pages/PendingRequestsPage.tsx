import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import RestartButton from '../components/shared/RestartButton';
import { formatOptionName } from '../utils/formatting';
import { loadRequests } from '../utils/localStorage';
import { usePageTitle } from '../utils/usePageTitle';
import type { SubmittedRequest } from '../types';

const LOAN_LABELS: Record<SubmittedRequest['loanType'], string> = {
  auto: 'Auto loan',
  personal: 'Personal loan',
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? 'Date unavailable'
    : d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function loadSorted(): SubmittedRequest[] {
  return [...loadRequests()].sort(
    (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime(),
  );
}

export function PendingRequestsPage() {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [requests] = useState<SubmittedRequest[]>(loadSorted);

  usePageTitle('My Requests');

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold text-slate-900 focus:outline-none">
        My requests
      </h1>

      {requests.length === 0 ? (
        <div className="mt-4">
          <p className="text-slate-700">
            You haven&apos;t submitted any requests yet. When you&apos;re ready, we can help you
            explore your options.
          </p>
          <p className="mt-4">
            <Link to="/" className="text-sky-700 underline">
              Get started
            </Link>
          </p>
        </div>
      ) : (
        <>
          <p className="mt-3 text-slate-700">
            Here are the requests you&apos;ve sent us, newest first. A representative will contact
            you about each one.
          </p>
          <ul className="mt-6 space-y-4">
            {requests.map((r) => (
              <li
                key={r.id}
                className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="text-lg font-medium text-slate-900">
                    {formatOptionName(r.selectedOption)}
                  </h2>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-900">
                    Status: {r.status}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm text-slate-700">
                  <dt className="font-medium">Submitted</dt>
                  <dd>
                    <time dateTime={r.submittedAt}>{formatDate(r.submittedAt)}</time>
                  </dd>
                  <dt className="font-medium">Loan</dt>
                  <dd>{LOAN_LABELS[r.loanType] ?? r.loanType}</dd>
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <RestartButton />
          </div>
        </>
      )}
    </div>
  );
}

export default PendingRequestsPage;
