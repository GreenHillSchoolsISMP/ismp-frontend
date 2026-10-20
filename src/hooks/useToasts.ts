import { useCallback, useRef, useState } from 'react';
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

  return { toasts, pushToast };
};
