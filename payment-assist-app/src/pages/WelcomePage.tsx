import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import usePageTitle from '../utils/usePageTitle';

/** Small inline icons (no external icon dependency). Decorative — aria-hidden. */
function ClockIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 text-teal-700"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function ScaleIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 text-teal-700"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 4v16M6 20h12M4 8l8-3 8 3" />
      <path d="M4 8l-2 5a3 3 0 0 0 6 0L6 8M20 8l-2 5a3 3 0 0 0 6 0l-2-5" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 text-teal-700"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z" />
      <path d="M9 12l2 2 4-4" />
    </svg>
  );
}

const benefits = [
  { icon: <ClockIcon />, text: 'Takes about 2 minutes' },
  { icon: <ScaleIcon />, text: 'See the real cost of each option' },
  { icon: <ShieldIcon />, text: 'Private, and no judgment' },
];

export function WelcomePage() {
  usePageTitle('Welcome');
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="rounded-lg bg-white p-6 text-center shadow-sm sm:p-12">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-3xl font-bold tracking-tight text-slate-900 focus:outline-none sm:text-4xl"
      >
        Can&rsquo;t make your next payment?
        <br />
        See your options in minutes.
      </h1>
      <p className="mx-auto mt-4 max-w-md text-lg text-slate-600">
        Answer a few questions and we&rsquo;ll show you what you qualify for &mdash; and what
        each choice means for your loan.
      </p>

      <Link
        to="/questionnaire"
        className="mt-8 inline-block rounded-md bg-teal-700 px-8 py-3 text-lg font-semibold text-white hover:bg-teal-800 focus:outline-none focus-visible:ring-4 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
      >
        Get started
      </Link>

      <ul className="mx-auto mt-10 flex max-w-lg flex-col justify-center gap-3 text-left sm:flex-row sm:gap-6">
        {benefits.map((b) => (
          <li key={b.text} className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <span className="shrink-0">{b.icon}</span>
            {b.text}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default WelcomePage;
