import { useEffect } from 'react';

export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} — Payment Assist`;
    return () => {
      document.title = 'Payment Assist';
    };
  }, [title]);
}

export default usePageTitle;
