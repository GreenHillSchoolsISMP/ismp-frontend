import { useCallback, useEffect, useRef, useState } from 'react';
import type { Toast, ToastType } from '../types';

const TOAST_TTL_MS = 3000;

export const useToasts = () => {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current = [];
    },
    [],
  );

  const pushToast = useCallback((message: string, type: ToastType = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
      timers.current = timers.current.filter((item) => item !== timer);
    }, TOAST_TTL_MS);
    timers.current.push(timer);
  }, []);

  return { toasts, pushToast };
};
