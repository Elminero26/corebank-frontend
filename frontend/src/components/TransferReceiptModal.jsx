import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Printer,
  X,
} from 'lucide-react';
import { formatCurrency, formatDate, formatDateTime, formatIban } from '../utils/formatters.js';

export function TransferReceiptModal({ receipt, onClose }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!receipt) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [receipt, onClose]);

  if (!receipt) return null;

  const {
    transferReference,
    executedAt,
    amount,
    currency,
    concept,
    channel,
    operationDate,
    sourceAccount,
    destinationAccount,
    debitMovement,
    creditMovement,
  } = receipt;

  const handleCopySummary = async () => {
    const text = [
      'JUSTIFICANTE DE TRANSFERENCIA · COREBANK DIGITAL',
      `Referencia: ${transferReference}`,
      `Fecha y hora: ${formatDateTime(executedAt)}`,
      `Importe: ${formatCurrency(amount, currency)}`,
      `Concepto: ${concept}`,
      `Canal: ${channel}`,
      '',
      `ORIGEN: ${sourceAccount?.holderName || 'Cuenta origen'} (${debitMovement.accountNumber})`,
      `  ID Cargo: ${debitMovement.movementId}`,
      `  Saldo anterior -> resultante: ${formatCurrency(
        sourceAccount?.balanceBefore,
        currency
      )} -> ${formatCurrency(debitMovement.balanceAfter, currency)}`,
      '',
      `DESTINO: ${destinationAccount?.holderName || 'Cuenta destino'} (${creditMovement.accountNumber})`,
      `  ID Abono: ${creditMovement.movementId}`,
      `  Saldo anterior -> resultante: ${formatCurrency(
        destinationAccount?.balanceBefore,
        currency
      )} -> ${formatCurrency(creditMovement.balanceAfter, currency)}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  return (
    <div
      className="modal-backdrop print-receipt-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="transfer-receipt-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-card modal-card--wide print-receipt-card">
        <div className="modal-card__header">
          <div className="modal-card__title-wrap">
            <span className="modal-card__icon modal-card__icon--success" aria-hidden="true">
              <CheckCircle2 size={20} />
            </span>
            <div>
              <h3 id="transfer-receipt-title" className="modal-card__title">
                Justificante de Transferencia
              </h3>
              <p className="modal-card__endpoint mono">
                Referencia {transferReference} · {formatDateTime(executedAt)}
              </p>
            </div>
          </div>

          <button
            type="button"
            className="modal-close no-print"
            onClick={onClose}
            aria-label="Cerrar justificante"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-card__body">
          <div className="receipt-hero receipt-hero--transfer">
            <div className="receipt-hero__badges">
              <span className="badge badge--credit">Contabilizada (POSTED)</span>
              <span className="badge badge--neutral mono">{channel}</span>
              <span className="badge badge--neutral tabular-nums">
                Fecha op.: {formatDate(operationDate)}
              </span>
            </div>

            <div className="receipt-hero__amount tabular-nums">
              {formatCurrency(amount, currency)}
            </div>
            <div className="receipt-hero__concept">{concept}</div>
          </div>

          <div className="receipt-legs">
            {/* Cuenta Origen */}
            <div className="receipt-leg receipt-leg--source">
              <div className="receipt-leg__header">
                <span className="receipt-leg__tag text-negative">
                  <ArrowUpRight size={14} aria-hidden="true" />
                  Cuenta Origen (DEBIT)
                </span>
                <span className="badge badge--debit">
                  −{formatCurrency(debitMovement.amount, currency)}
                </span>
              </div>

              <div className="receipt-leg__holder">
                {sourceAccount?.holderName || 'Cuenta origen'}
              </div>
              <div className="receipt-leg__iban mono">{formatIban(debitMovement.accountNumber)}</div>

              <div className="receipt-leg__balance tabular-nums">
                <span>{formatCurrency(sourceAccount?.balanceBefore, currency)}</span>
                <ArrowRight size={13} aria-hidden="true" />
                <strong>{formatCurrency(debitMovement.balanceAfter, currency)}</strong>
              </div>

              <div className="receipt-leg__id mono">ID: {debitMovement.movementId}</div>
            </div>

            {/* Cuenta Destino */}
            <div className="receipt-leg receipt-leg--dest">
              <div className="receipt-leg__header">
                <span className="receipt-leg__tag text-positive">
                  <ArrowDownLeft size={14} aria-hidden="true" />
                  Cuenta Destino (CREDIT)
                </span>
                <span className="badge badge--credit">
                  +{formatCurrency(creditMovement.amount, currency)}
                </span>
              </div>

              <div className="receipt-leg__holder">
                {destinationAccount?.holderName || 'Cuenta destino'}
              </div>
              <div className="receipt-leg__iban mono">
                {formatIban(creditMovement.accountNumber)}
              </div>

              <div className="receipt-leg__balance tabular-nums">
                <span>{formatCurrency(destinationAccount?.balanceBefore, currency)}</span>
                <ArrowRight size={13} aria-hidden="true" />
                <strong>{formatCurrency(creditMovement.balanceAfter, currency)}</strong>
              </div>

              <div className="receipt-leg__id mono">ID: {creditMovement.movementId}</div>
            </div>
          </div>
        </div>

        <div className="modal-card__footer modal-card__footer--spread no-print">
          <div className="table-toolbar">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleCopySummary}
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Justificante copiado' : 'Copiar justificante'}
            </button>

            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => window.print()}
            >
              <Printer size={14} />
              Imprimir / PDF
            </button>
          </div>

          <button type="button" className="btn btn--primary btn--sm" onClick={onClose}>
            Finalizar
          </button>
        </div>
      </div>
    </div>
  );
}
