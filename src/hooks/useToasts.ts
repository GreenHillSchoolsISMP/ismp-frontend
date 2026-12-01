import { useCallback, useEffect, useRef, useState } from 'react';
import type { Toast } from '../types';

const TOAST_TTL = 3000;

/** Shared toast queue used by every dashboard page. */
export const useToasts = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  const pushToast = useCallback((message: string, type: Toast['type'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((current) => [...current, { id, message, type }]);

    const timer = window.setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id));
      timers.current = timers.current.filter((t) => t !== timer);
    }, TOAST_TTL);

    timers.current.push(timer);
  }, []);

  // Stop pending toast timers when the component goes away, so none of them
  // updates state after unmount.
  useEffect(() => {
    const pending = timers;
    return () => {
      pending.current.forEach((timer) => window.clearTimeout(timer));
      pending.current = [];
    };
  }, []);

  return { toasts, pushToast };
};
