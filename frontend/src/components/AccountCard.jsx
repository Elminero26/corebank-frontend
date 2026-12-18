import { CreditCard, Lock } from 'lucide-react';
import { ACCOUNT_STATUS_LABELS } from '../utils/constants.js';
import { formatCurrency, formatIban } from '../utils/formatters.js';

export function AccountCard({ account, isSelected, onSelect }) {
  const statusKey = String(account.status || 'ACTIVE').toLowerCase();
  const statusLabel = ACCOUNT_STATUS_LABELS[account.status] || account.status;
  const isBlocked = account.status === 'BLOCKED' || account.status === 'CLOSED';

  return (
    <button
      type="button"
      className={`account-card ${isSelected ? 'is-selected' : ''} ${
        isBlocked ? 'is-blocked' : ''
      }`}
      onClick={() => onSelect(account.accountNumber)}
      aria-pressed={isSelected}
    >
      <div className="account-card__top">
        <span className="account-card__icon" aria-hidden="true">
          {isBlocked ? <Lock size={16} /> : <CreditCard size={16} />}
        </span>
        <span className={`badge badge--account-${statusKey}`}>{statusLabel}</span>
      </div>

      <div className="account-card__holder">{account.holderName || 'Cuenta bancaria'}</div>
      <div className="account-card__iban mono">{formatIban(account.accountNumber)}</div>

      <div className="account-card__footer">
        <div className="account-card__balance tabular-nums">
          {account.balance !== null && account.balance !== undefined
            ? formatCurrency(account.balance, account.currency)
            : 'Sin saldo cargado'}
        </div>
        <span className="account-card__currency mono">{account.currency || 'EUR'}</span>
      </div>
    </button>
  );
}
