import type { SubmittedRequest } from '../types';

export const STORAGE_KEY = 'payment_assist_requests';

/** True only if `v` has the required SubmittedRequest string fields. */
function isSubmittedRequest(v: unknown): v is SubmittedRequest {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.submittedAt === 'string' &&
    typeof r.selectedOption === 'string' &&
    typeof r.loanType === 'string' &&
    typeof r.borrowerName === 'string' &&
    typeof r.contactMethod === 'string' &&
    typeof r.contactDetails === 'string' &&
    typeof r.status === 'string'
  );
}

export function loadRequests(): SubmittedRequest[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    // Guard against a corrupted or old-schema payload: keep only well-formed
    // entries so a single bad record can't crash the pending-requests view.
    return Array.isArray(parsed) ? parsed.filter(isSubmittedRequest) : [];
  } catch {
    return [];
  }
}

export function saveRequest(request: SubmittedRequest): void {
  try {
    const existing = loadRequests();
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...existing, request]));
  } catch {
    // Swallow write errors (e.g. QuotaExceededError) so the confirmation screen still renders.
  }
}
