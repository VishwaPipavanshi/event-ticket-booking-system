import { AlertCircleIcon, CheckCircleIcon, XIcon } from './Icons';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) {
    return null;
  }

  const styles =
    toast.type === 'success'
      ? 'border-emerald-200 bg-emerald-50/95 text-emerald-900 shadow-emerald-500/10'
      : toast.type === 'error'
        ? 'border-rose-200 bg-rose-50/95 text-rose-900 shadow-rose-500/10'
        : 'border-indigo-200 bg-indigo-50/95 text-indigo-900 shadow-indigo-500/10';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-toast-in fixed top-20 right-4 z-50 flex max-w-md items-start gap-3 rounded-2xl border px-4 py-3 shadow-xl backdrop-blur-md ${styles}`}
    >
      {toast.type === 'error' ? (
        <AlertCircleIcon className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
      ) : (
        <CheckCircleIcon
          className={`mt-0.5 h-5 w-5 shrink-0 ${
            toast.type === 'success' ? 'text-emerald-600' : 'text-indigo-600'
          }`}
        />
      )}
      <p className="text-sm font-medium leading-relaxed">{toast.text}</p>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="ml-auto rounded-lg p-1 opacity-60 transition hover:bg-black/5 hover:opacity-100"
      >
        <XIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
