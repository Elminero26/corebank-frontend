import {
  AlertTriangle,
  CheckCircle2,
  ServerCrash,
  ShieldAlert,
  X,
} from 'lucide-react';

function ToastIcon({ variant }) {
  switch (variant) {
    case 'success':
      return <CheckCircle2 size={17} aria-hidden="true" />;
    case 'validation':
      return <AlertTriangle size={17} aria-hidden="true" />;
    case 'business':
      return <ShieldAlert size={17} aria-hidden="true" />;
    default:
      return <ServerCrash size={17} aria-hidden="true" />;
  }
}

export function ToastStack({ toasts, onDismiss }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-label="Notificaciones">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`toast toast--${toast.variant || 'error'}`}
          role={toast.variant === 'success' ? 'status' : 'alert'}
        >
          <span className="toast__icon">
            <ToastIcon variant={toast.variant} />
          </span>

          <div className="toast__body">
            <div className="toast__header">
              <strong className="toast__title">{toast.title}</strong>
              {toast.code && <span className="toast__code mono">{toast.code}</span>}
            </div>
            {toast.message && <p className="toast__message">{toast.message}</p>}
          </div>

          <button
            type="button"
            className="toast__close"
            onClick={() => onDismiss(toast.id)}
            aria-label="Cerrar notificación"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
