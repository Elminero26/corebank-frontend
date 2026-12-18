import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Copy,
  CreditCard,
  Lock,
  TrendingUp,
} from 'lucide-react';
import { ACCOUNT_STATUS_LABELS } from '../utils/constants.js';
import { formatCurrency, formatDateTime, formatIban } from '../utils/formatters.js';

export function AccountBalanceCard({
  accountNumber,
  selectedAccount,
  loadingAccount,
  movements,
}) {
  const [copied, setCopied] = useState(false);

  const currency = selectedAccount?.currency || 'EUR';
  const statusKey = String(selectedAccount?.status || '').toLowerCase();
  const statusLabel = selectedAccount?.status
    ? ACCOUNT_STATUS_LABELS[selectedAccount.status] || selectedAccount.status
    : 'Sin verificar';
  const isInactive = selectedAccount?.status === 'BLOCKED' || selectedAccount?.status === 'CLOSED';

  const totals = movements.reduce(
    (acc, mov) => {
      const value = Number(mov.amount) || 0;
      if (mov.movementType === 'CREDIT') {
        acc.credits += value;
        acc.creditCount += 1;
      } else if (mov.movementType === 'DEBIT') {
        acc.debits += value;
        acc.debitCount += 1;
      }
      return acc;
    },
    { credits: 0, debits: 0, creditCount: 0, debitCount: 0 }
  );

  const netFlow = totals.credits - totals.debits;

  const handleCopyIban = async () => {
    const target = selectedAccount?.accountNumber || accountNumber;
    if (!target) return;
    try {
      await navigator.clipboard.writeText(target);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback silencioso si el navegador bloquea el portapapeles
    }
  };

  return (
    <article className="card account-hero">
      <div className="account-hero__main">
        <div className="account-hero__left">
          <div className="account-hero__eyebrow">
            <span className="account-hero__icon" aria-hidden="true">
              {isInactive ? <Lock size={16} /> : <CreditCard size={16} />}
            </span>
            <span>Ficha de Cuenta · Capa ASO / APX</span>
            {selectedAccount ? (
              <span className={`badge badge--account-${statusKey}`}>{statusLabel}</span>
            ) : (
              <span className="badge badge--neutral">{statusLabel}</span>
            )}
          </div>

          <h2 className="account-hero__holder">
            {selectedAccount?.holderName || 'Cuenta consultada'}
          </h2>

          <div className="account-hero__iban-row">
            <span className="account-hero__iban mono">
              {formatIban(selectedAccount?.accountNumber || accountNumber)}
            </span>
            <button
              type="button"
              className="copy-pill"
              onClick={handleCopyIban}
              title="Copiar número de cuenta sin espacios"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              {copied ? 'Copiado' : 'Copiar IBAN'}
            </button>
          </div>
        </div>

        <div className="account-hero__balance-box">
          <span className="account-hero__balance-label">Saldo disponible</span>
          <div className="account-hero__balance tabular-nums">
            {loadingAccount && !selectedAccount ? (
              <span className="skeleton skeleton--value" aria-label="Cargando saldo" />
            ) : selectedAccount ? (
              formatCurrency(selectedAccount.balance, currency)
            ) : (
              '—'
            )}
          </div>
          <span className="account-hero__updated">
            {selectedAccount?.updatedAt
              ? `Actualizado: ${formatDateTime(selectedAccount.updatedAt)}`
              : `Divisa: ${currency}`}
          </span>
        </div>
      </div>

      <div className="account-hero__stats">
        <div className="flow-stat">
          <span className="flow-stat__label">
            <ArrowDownLeft size={14} className="text-positive" aria-hidden="true" />
            Ingresos ({totals.creditCount})
          </span>
          <span className="flow-stat__value text-positive tabular-nums">
            +{formatCurrency(totals.credits, currency)}
          </span>
        </div>

        <div className="flow-stat">
          <span className="flow-stat__label">
            <ArrowUpRight size={14} className="text-negative" aria-hidden="true" />
            Cargos ({totals.debitCount})
          </span>
          <span className="flow-stat__value text-negative tabular-nums">
            −{formatCurrency(totals.debits, currency)}
          </span>
        </div>

        <div className="flow-stat">
          <span className="flow-stat__label">
            <TrendingUp size={14} aria-hidden="true" />
            Flujo neto listado
          </span>
          <span
            className={`flow-stat__value tabular-nums ${
              netFlow > 0 ? 'text-positive' : netFlow < 0 ? 'text-negative' : ''
            }`}
          >
            {netFlow > 0 ? '+' : netFlow < 0 ? '−' : ''}
            {formatCurrency(Math.abs(netFlow), currency)}
          </span>
        </div>
      </div>

      {isInactive && (
        <div className="account-hero__notice" role="note">
          <AlertTriangle size={15} aria-hidden="true" />
          <span>
            Esta cuenta está en estado <strong>{selectedAccount.status}</strong>. Cualquier intento
            de transacción será rechazado por la capa APX con{' '}
            <code>422 APX_ACCOUNT_INACTIVE</code> (ideal para pruebas de negocio).
          </span>
        </div>
      )}
    </article>
  );
}
