/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      onDismiss();
    }, 4000);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-11/12 max-w-md pointer-events-auto"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border transition-all ${
          isSuccess
            ? 'bg-slate-900 text-white border-slate-800'
            : 'bg-rose-900 text-white border-rose-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isSuccess ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-5 h-5 text-rose-300 shrink-0" aria-hidden="true" />
          )}
          <span className="text-sm font-medium leading-snug break-words">{toast.text}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-slate-300 hover:text-white rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          aria-label="Dismiss notification"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
