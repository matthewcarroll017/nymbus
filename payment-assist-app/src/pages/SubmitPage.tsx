import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppState } from '../context/AppContext';
import ImpactBadge from '../components/results/ImpactBadge';
import BackButton from '../components/shared/BackButton';
import RestartButton from '../components/shared/RestartButton';
import { formatOptionName } from '../utils/formatting';
import { saveRequest } from '../utils/localStorage';
import { usePageTitle } from '../utils/usePageTitle';
import type { SubmittedRequest } from '../types';

type ContactMethod = 'phone' | 'email';

interface FormErrors {
  borrowerName?: string;
  contactMethod?: string;
  contactDetails?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSubmitForm(
  borrowerName: string,
  contactMethod: ContactMethod | '',
  contactDetails: string,
): FormErrors {
  const errors: FormErrors = {};
  if (!borrowerName.trim()) errors.borrowerName = 'Please tell us your name so we know who to contact.';
  if (!contactMethod) errors.contactMethod = 'Please choose how you would like us to reach you.';
  const details = contactDetails.trim();
  if (!details) {
    errors.contactDetails =
      contactMethod === 'email'
        ? 'Please enter your email address.'
        : contactMethod === 'phone'
          ? 'Please enter your phone number.'
          : 'Please enter your contact details.';
  } else if (contactMethod === 'email' && !EMAIL_PATTERN.test(details)) {
    errors.contactDetails = 'That email address doesn\u2019t look quite right. Please check it and try again.';
  } else if (contactMethod === 'phone') {
    const digits = details.replace(/\D/g, '').length;
    // 10 digits (US) up to 15 (E.164 international max). An upper bound rejects
    // pasted junk; anything outside this range isn't a usable phone number.
    if (digits < 10 || digits > 15) {
      errors.contactDetails = 'Please enter a valid phone number (10 to 15 digits).';
    }
  }
  return errors;
}

const inputCls =
  'mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500';
const radioCls =
  'flex cursor-pointer items-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-800 has-[:checked]:border-sky-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sky-500';
const primaryBtn =
  'inline-flex w-full items-center justify-center rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 sm:w-auto';

export function SubmitPage() {
  const { selectedOption, eligibleOptions, loan } = useAppState();
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [borrowerName, setBorrowerName] = useState('');
  const [contactMethod, setContactMethod] = useState<ContactMethod | ''>('');
  const [contactDetails, setContactDetails] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});

  usePageTitle('Submit Request');

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  if (!selectedOption || !loan) return null;

  const option = eligibleOptions?.find((o) => o.type === selectedOption);
  const name = formatOptionName(selectedOption);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const found = validateSubmitForm(borrowerName, contactMethod, contactDetails);
    setErrors(found);
    if (Object.keys(found).length > 0 || !contactMethod) return;

    const request: SubmittedRequest = {
      id: crypto.randomUUID(),
      submittedAt: new Date().toISOString(),
      selectedOption,
      loanType: loan.loanType,
      borrowerName: borrowerName.trim(),
      contactMethod,
      contactDetails: contactDetails.trim(),
      status: 'Pending',
    };
    dispatch({ type: 'ADD_SUBMITTED_REQUEST', payload: request });
    saveRequest(request);
    navigate('/confirmation');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-2xl font-semibold text-slate-900 focus:outline-none"
      >
        You&apos;re almost done
      </h1>
      <p className="mt-2 text-slate-700">
        Take a moment to review your choice. Nothing is final yet, and a real person will follow
        up with you before anything changes on your loan.
      </p>

      <section aria-labelledby="summary-heading" className="mt-6">
        <h2 id="summary-heading" className="text-lg font-medium text-slate-900">
          Your selected option: {name}
        </h2>
        {option && (
          <div className="mt-3">
            <ImpactBadge impact={option.impact} isFeeWaived={option.isFeeWaived} />
          </div>
        )}
        <p className="mt-3 text-sm text-slate-600">
          What happens next: once you send this request, a representative will review it and
          contact you using the details below.
        </p>
      </section>

      <form onSubmit={handleSubmit} noValidate className="mt-8 space-y-6">
        <div>
          <label htmlFor="borrowerName" className="block text-sm font-medium text-slate-900">
            Your full name
          </label>
          <input
            id="borrowerName"
            type="text"
            autoComplete="name"
            value={borrowerName}
            onChange={(e) => setBorrowerName(e.target.value)}
            aria-invalid={!!errors.borrowerName}
            aria-describedby={errors.borrowerName ? 'borrowerName-error' : undefined}
            className={inputCls}
          />
          {errors.borrowerName && (
            <p id="borrowerName-error" role="alert" className="mt-1 text-sm text-red-700">
              {errors.borrowerName}
            </p>
          )}
        </div>

        <fieldset aria-describedby={errors.contactMethod ? 'contactMethod-error' : undefined}>
          <legend className="text-sm font-medium text-slate-900">
            How would you like us to reach you?
          </legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {(['phone', 'email'] as const).map((m) => (
              <label key={m} className={radioCls}>
                <input
                  type="radio"
                  name="contactMethod"
                  value={m}
                  checked={contactMethod === m}
                  onChange={() => setContactMethod(m)}
                  className="h-4 w-4 focus:outline-none"
                />
                {m === 'phone' ? 'Phone' : 'Email'}
              </label>
            ))}
          </div>
          {errors.contactMethod && (
            <p id="contactMethod-error" role="alert" className="mt-1 text-sm text-red-700">
              {errors.contactMethod}
            </p>
          )}
        </fieldset>

        <div>
          <label htmlFor="contactDetails" className="block text-sm font-medium text-slate-900">
            {contactMethod === 'email'
              ? 'Your email address'
              : contactMethod === 'phone'
                ? 'Your phone number'
                : 'Your phone number or email address'}
          </label>
          <input
            id="contactDetails"
            type={contactMethod === 'email' ? 'email' : 'text'}
            inputMode={contactMethod === 'email' ? 'email' : 'tel'}
            value={contactDetails}
            onChange={(e) => setContactDetails(e.target.value)}
            aria-invalid={!!errors.contactDetails}
            aria-describedby={errors.contactDetails ? 'contactDetails-error' : undefined}
            className={inputCls}
          />
          {errors.contactDetails && (
            <p id="contactDetails-error" role="alert" className="mt-1 text-sm text-red-700">
              {errors.contactDetails}
            </p>
          )}
        </div>

        <button type="submit" className={primaryBtn}>
          Send my request
        </button>
      </form>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <BackButton onClick={() => navigate('/results')} label="Back to your options" />
        <RestartButton />
      </div>
    </div>
  );
}

export default SubmitPage;
