import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { saveRequest, loadRequests, STORAGE_KEY } from './localStorage';
import type { SubmittedRequest } from '../types';

function makeRequest(id: string): SubmittedRequest {
  return {
    id,
    submittedAt: '2025-01-15T12:00:00.000Z',
    selectedOption: 'skip-a-pay',
    loanType: 'auto',
    borrowerName: 'Jane Doe',
    contactMethod: 'email',
    contactDetails: 'jane@example.com',
    status: 'Pending',
  };
}

describe('localStorage persistence', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('round-trips a saved request', () => {
    const req = makeRequest('a');
    saveRequest(req);
    expect(loadRequests()).toEqual([req]);
  });

  it('persists multiple requests across saves', () => {
    const reqs = [makeRequest('a'), makeRequest('b'), makeRequest('c')];
    reqs.forEach(saveRequest);
    expect(loadRequests()).toEqual(reqs);
  });

  it('returns [] for missing key', () => {
    expect(loadRequests()).toEqual([]);
  });

  it('returns [] for corrupt JSON without throwing', () => {
    localStorage.setItem(STORAGE_KEY, 'not valid json');
    expect(() => loadRequests()).not.toThrow();
    expect(loadRequests()).toEqual([]);
  });

  it('filters out malformed entries from a corrupted/old-schema payload', () => {
    const good = makeRequest('good');
    const bad = { id: 'bad', selectedOption: 'skip-a-pay' }; // missing required fields
    localStorage.setItem(STORAGE_KEY, JSON.stringify([good, bad, null, 'nope', 42]));
    expect(loadRequests()).toEqual([good]);
  });

  it('does not throw when setItem throws QuotaExceededError', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError');
    });
    expect(() => saveRequest(makeRequest('a'))).not.toThrow();
  });
});
