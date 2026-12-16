import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { usePageTitle } from './usePageTitle';

describe('usePageTitle', () => {
  it('sets the title and resets it on unmount', () => {
    const { unmount } = renderHook(() => usePageTitle('Your options'));
    expect(document.title).toBe('Your options — Payment Assist');
    unmount();
    expect(document.title).toBe('Payment Assist');
  });

  it('updates when the title changes', () => {
    const { rerender } = renderHook(({ t }) => usePageTitle(t), {
      initialProps: { t: 'A' },
    });
    expect(document.title).toBe('A — Payment Assist');
    rerender({ t: 'B' });
    expect(document.title).toBe('B — Payment Assist');
  });
});
