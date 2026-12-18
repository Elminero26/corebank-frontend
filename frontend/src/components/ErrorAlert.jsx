import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Lightbulb,
  SearchX,
  ServerCrash,
  ShieldAlert,
  WifiOff,
  X,
} from 'lucide-react';
import {
  FIELD_LABELS,
  buildRawErrorResponse,
  resolveErrorMeta,
} from '../utils/errorCatalog.js';

function CategoryIcon({ category }) {
  switch (category) {
    case 'validation':
      return <AlertTriangle size={18} aria-hidden="true" />;
    case 'business':
      return <ShieldAlert size={18} aria-hidden="true" />;
    case 'not_found':
      return <SearchX size={18} aria-hidden="true" />;
    case 'network':
      return <WifiOff size={18} aria-hidden="true" />;
    default:
      return <ServerCrash size={18} aria-hidden="true" />;
  }
}

export function ErrorAlert({
  title,
  error,
  compact = false,
  onDismiss,
  actionLabel,
  onAction,
}) {
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [showRawJson, setShowRawJson] = useState(false);

  if (!error) return null;

  const meta = resolveErrorMeta(error);
  const resolvedTitle = title || meta.title;
  const variantClass = `alert--${meta.category}`;

  const handleCopyTrace = async () => {
    if (!error.traceId) return;
    try {
      await navigator.clipboard.writeText(error.traceId);
      setCopiedTrace(true);
      window.setTimeout(() => setCopiedTrace(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div
      className={`alert alert--rich ${variantClass} ${compact ? 'alert--compact' : ''}`}
      role="alert"
      aria-live="assertive"
    >
      <div className="alert__top">
        <div className="alert__icon-badge">
          <CategoryIcon category={meta.category} />
        </div>

        <div className="alert__content">
          <div className="alert__header">
            <div className="alert__title-stack">
              <span className="alert__category">{meta.badgeLabel}</span>
              <strong className="alert__title">{resolvedTitle}</strong>
            </div>

            <div className="alert__right">
              <span className="alert__code">
                {error.code} · HTTP {error.status || 'ERR'}
              </span>
              {onDismiss && (
                <button
                  type="button"
                  className="alert__dismiss"
                  onClick={onDismiss}
                  aria-label="Cerrar alerta"
                >
                  <X size={15} />
                </button>
              )}
            </div>
          </div>

          <p className="alert__message">{error.message}</p>

          {Array.isArray(error.errors) && error.errors.length > 0 && (
            <ul className="alert__list">
              {error.errors.map((item, idx) => (
                <li key={`${item.field || 'field'}-${idx}`}>
                  <strong>{FIELD_LABELS[item.field] || item.field}</strong>{' '}
                  <code className="alert__field-key">({item.field})</code>: {item.message}
                  {item.rejectedValue !== null &&
                    item.rejectedValue !== undefined &&
                    item.rejectedValue !== '' && (
                      <span className="alert__rejected">
                        {' '}
                        · recibido: <code>{String(item.rejectedValue)}</code>
                      </span>
                    )}
                </li>
              ))}
            </ul>
          )}

          {meta.suggestion && (
            <div className="alert__suggestion">
              <Lightbulb size={14} aria-hidden="true" />
              <span>{meta.suggestion}</span>
            </div>
          )}

          <div className="alert__footer">
            <div className="alert__footer-left">
              {actionLabel && onAction && (
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={onAction}
                >
                  {actionLabel}
                </button>
              )}

              {error.traceId && (
                <span className="alert__trace-chip">
                  Trace: <code>{error.traceId}</code>
                  <button
                    type="button"
                    className="alert__copy-btn"
                    onClick={handleCopyTrace}
                    title="Copiar X-Correlation-Id"
                  >
                    {copiedTrace ? <Check size={12} /> : <Copy size={12} />}
                    {copiedTrace ? 'Copiado' : 'Copiar'}
                  </button>
                </span>
              )}
            </div>

            <button
              type="button"
              className="alert__raw-toggle"
              onClick={() => setShowRawJson((prev) => !prev)}
              aria-expanded={showRawJson}
            >
              {showRawJson ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
              {showRawJson ? 'Ocultar JSON técnico' : 'Ver JSON técnico'}
            </button>
          </div>

          {showRawJson && (
            <pre className="alert__raw-pre">
              <code>{JSON.stringify(buildRawErrorResponse(error), null, 2)}</code>
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
