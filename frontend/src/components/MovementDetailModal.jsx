import { useEffect, useState } from 'react';
import { Check, Copy, ReceiptText, X } from 'lucide-react';
import { ApiError, corebankApi } from '../api/corebankApi.js';
import { MOVEMENT_STATUS_LABELS, MOVEMENT_TYPE_LABELS } from '../utils/constants.js';
import { formatCurrency, formatDate, formatDateTime, formatIban } from '../utils/formatters.js';
import { ErrorAlert } from './ErrorAlert.jsx';

export function MovementDetailModal({ movementId, onClose }) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!movementId) return undefined;

    let cancelled = false;
    setLoading(true);
    setError(null);
    setDetail(null);

    corebankApi
      .getMovementById(movementId)
      .then((data) => {
        if (!cancelled) {
          setDetail(data);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof ApiError
              ? err
              : new ApiError({
                  code: 'UNEXPECTED_ERROR',
                  status: 0,
                  message: err?.message || 'No se pudo cargar el detalle del movimiento',
                })
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [movementId]);

  useEffect(() => {
    if (!movementId) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [movementId, onClose]);

  if (!movementId) return null;

  const isCredit = detail?.movementType === 'CREDIT';

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(movementId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="movement-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card">
        <div className="modal-card__header">
          <div className="modal-card__title-wrap">
            <span className="modal-card__icon" aria-hidden="true">
              <ReceiptText size={18} />
            </span>
            <div>
              <h3 id="movement-detail-title" className="modal-card__title">
                Detalle del Movimiento
              </h3>
              <p className="modal-card__endpoint mono">GET /api/v1/movements/{movementId}</p>
            </div>
          </div>

          <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="modal-card__body">
          {loading ? (
            <div className="table-state table-state--muted">
              <span className="spinner spinner--dark" aria-hidden="true" />
              <span>Consultando detalle en Capa ASO...</span>
            </div>
          ) : error ? (
            <ErrorAlert title="No se pudo obtener el detalle del movimiento" error={error} />
          ) : detail ? (
            <>
              <div className="receipt-hero">
                <div className="receipt-hero__badges">
                  <span className={`badge ${isCredit ? 'badge--credit' : 'badge--debit'}`}>
                    {MOVEMENT_TYPE_LABELS[detail.movementType] || detail.movementType} (
                    {detail.movementType})
                  </span>
                  <span
                    className={`badge badge--status-${String(detail.status || '').toLowerCase()}`}
                  >
                    {MOVEMENT_STATUS_LABELS[detail.status] || detail.status}
                  </span>
                </div>

                <div
                  className={`receipt-hero__amount tabular-nums ${
                    isCredit ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {isCredit ? '+' : '−'}
                  {formatCurrency(detail.amount, detail.currency)}
                </div>

                <div className="receipt-hero__concept">{detail.concept}</div>
              </div>

              <dl className="detail-grid">
                <div className="detail-item detail-item--full">
                  <dt>ID Movimiento</dt>
                  <dd className="mono detail-item__copy-row">
                    <span>{detail.movementId}</span>
                    <button type="button" className="copy-pill" onClick={handleCopyId}>
                      {copiedId ? <Check size={12} /> : <Copy size={12} />}
                      {copiedId ? 'Copiado' : 'Copiar'}
                    </button>
                  </dd>
                </div>

                <div className="detail-item detail-item--full">
                  <dt>Cuenta (IBAN)</dt>
                  <dd className="mono">{formatIban(detail.accountNumber)}</dd>
                </div>

                <div className="detail-item">
                  <dt>Saldo resultante</dt>
                  <dd className="tabular-nums">
                    <strong>{formatCurrency(detail.balanceAfter, detail.currency)}</strong>
                  </dd>
                </div>

                <div className="detail-item">
                  <dt>Divisa</dt>
                  <dd className="mono">{detail.currency}</dd>
                </div>

                <div className="detail-item">
                  <dt>Fecha de operación</dt>
                  <dd className="tabular-nums">{formatDate(detail.operationDate)}</dd>
                </div>

                <div className="detail-item">
                  <dt>Fecha valor</dt>
                  <dd className="tabular-nums">{formatDate(detail.valueDate)}</dd>
                </div>

                <div className="detail-item">
                  <dt>Canal de origen</dt>
                  <dd className="mono">{detail.channel}</dd>
                </div>

                <div className="detail-item">
                  <dt>Referencia externa</dt>
                  <dd className="mono">{detail.reference || '—'}</dd>
                </div>

                <div className="detail-item detail-item--full">
                  <dt>Timestamp de contabilización (UTC)</dt>
                  <dd className="mono tabular-nums">{formatDateTime(detail.createdAt)}</dd>
                </div>
              </dl>
            </>
          ) : null}
        </div>

        <div className="modal-card__footer">
          <button type="button" className="btn btn--secondary btn--sm" onClick={onClose}>
            Cerrar recibo
          </button>
        </div>
      </div>
    </div>
  );
}
