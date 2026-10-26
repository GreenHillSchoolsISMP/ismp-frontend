import React from 'react';
import type { Toast } from '../types';

interface ToastStackProps {
  toasts: Toast[];
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts }) => (
  <div className="gh-toast-container">
    {toasts.map((toast) => (
      <div key={toast.id} className={`gh-toast ${toast.type}`}>
        {toast.message}
      </div>
    ))}
  </div>
);

export default ToastStack;
