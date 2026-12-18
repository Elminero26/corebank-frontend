import { AlertCircle } from 'lucide-react';

export function ErrorAlert({ title = 'Error en la operación', error, compact = false }) {
  if (!error) return null;

  return (
    <div className={`alert alert--error ${compact ? 'alert--compact' : ''}`} role="alert">
      <div className="alert__header">
        <span className="alert__title-wrap">
          <AlertCircle size={16} aria-hidden="true" />
          <strong>{title}</strong>
        </span>
        <span className="alert__code">
          {error.code} · HTTP {error.status || 'ERR'}
        </span>
      </div>

      <p className="alert__message">{error.message}</p>

      {Array.isArray(error.errors) && error.errors.length > 0 && (
        <ul className="alert__list">
          {error.errors.map((item, idx) => (
            <li key={`${item.field || 'field'}-${idx}`}>
              <code>{item.field}</code>: {item.message}
              {item.rejectedValue !== null &&
                item.rejectedValue !== undefined &&
                item.rejectedValue !== '' && (
                  <span className="alert__rejected">
                    {' '}
                    (recibido: <code>{String(item.rejectedValue)}</code>)
                  </span>
                )}
            </li>
          ))}
        </ul>
      )}

      {error.traceId && (
        <div className="alert__trace">
          Trace ID (<code>X-Correlation-Id</code>): <code>{error.traceId}</code>
        </div>
      )}
    </div>
  );
}
