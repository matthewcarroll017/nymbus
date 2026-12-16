import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useAppState } from '../context/AppContext';
import RestartButton from '../components/shared/RestartButton';
import { formatOptionName } from '../utils/formatting';
import { usePageTitle } from '../utils/usePageTitle';
import type { OptionType } from '../types';

const NEEDS_OFFICER: OptionType[] = ['hardship', 'refinance', 'cash-out-refi'];

export function ConfirmationPage() {
  const { submittedRequests } = useAppState();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const request = submittedRequests[submittedRequests.length - 1];

  usePageTitle('Request Received');

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const h1 = 'text-2xl font-semibold text-slate-900 focus:outline-none';

  if (!request) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <h1 ref={headingRef} tabIndex={-1} className={h1}>
          We couldn&apos;t find a recent request
        </h1>
        <p className="mt-3 text-slate-700">
          It looks like there isn&apos;t a request to show here. You can head back to the start
          whenever you&apos;re ready.
        </p>
        <p className="mt-4">
          <Link to="/" className="text-sky-700 underline">
            Go to the home page
          </Link>
        </p>
      </div>
    );
  }

  const name = formatOptionName(request.selectedOption);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 ref={headingRef} tabIndex={-1} className={h1}>
        Thank you, {request.borrowerName}. We&apos;ve got your request.
      </h1>
      <p className="mt-3 text-slate-700">
        You took a helpful step today. We&apos;ve received your request for{' '}
        <strong>{name}</strong>.
      </p>
      <p className="mt-3 text-slate-700">
        A representative will reach out within 1-2 business days via {request.contactMethod} at{' '}
        {request.contactDetails}.
      </p>
      {NEEDS_OFFICER.includes(request.selectedOption) && (
        <p className="mt-3 rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
          This option requires a conversation with a loan officer and may involve additional
          steps. They&apos;ll walk you through everything.
        </p>
      )}
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <RestartButton />
        <Link to="/pending" className="text-sky-700 underline">
          View my requests
        </Link>
      </div>
    </div>
  );
}

export default ConfirmationPage;
