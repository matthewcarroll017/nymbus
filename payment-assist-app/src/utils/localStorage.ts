import type { SubmittedRequest } from '../types';

export const STORAGE_KEY = 'payment_assist_requests';

export function loadRequests(): SubmittedRequest[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as SubmittedRequest[]) : [];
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
