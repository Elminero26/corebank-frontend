import { Activity, ArrowLeftRight, RefreshCw, Wallet } from 'lucide-react';
import { ACCOUNT_STATUS_LABELS } from '../utils/constants.js';
import { formatCurrency, formatDateTime, formatIban } from '../utils/formatters.js';

export function KpiStrip({
  accountNumber,
  selectedAccount,
  accountError,
  loadingAccount,
  movements,
  movementsTotal,
  backendStatus,
  lastSyncAt,
  onCheckHealth,
}) {
  const balanceText = selectedAccount
    ? formatCurrency(selectedAccount.balance, selectedAccount.currency)
    : accountError
      ? 'No disponible'
      : '—';

  const accountStatusKey = selectedAccount?.status || null;
  const accountStatusLabel = accountStatusKey
    ? ACCOUNT_STATUS_LABELS[accountStatusKey] || accountStatusKey
    : null;

  const creditCount = movements.filter((m) => m.movementType === 'CREDIT').length;
  const debitCount = movements.filter((m) => m.movementType === 'DEBIT').length;

  const backendOnline = backendStatus === 'online';
  const backendChecking = backendStatus === 'checking';

  const statusBadgeClass = backendChecking
    ? 'status-pill status-pill--checking'
    : backendOnline
      ? 'status-pill status-pill--online'
      : 'status-pill status-pill--offline';

  const statusLabel = backendChecking ? 'Comprobando...' : backendOnline ? 'Online' : 'Offline';

  return (
    <div className="kpi-grid" aria-label="Indicadores clave de cuenta y sistema">
      <article className="kpi-card">
        <div className="kpi-card__top">
          <span className="kpi-card__label">
            <Wallet size={14} aria-hidden="true" />
            Saldo actual
          </span>
          {accountStatusLabel ? (
            <span className={`badge badge--account-${accountStatusKey.toLowerCase()}`}>
              {accountStatusLabel}
            </span>
          ) : (
            <span className="badge badge--neutral">Sin datos</span>
          )}
        </div>

        <div className="kpi-card__value tabular-nums">
          {loadingAccount && !selectedAccount ? (
            <span className="skeleton skeleton--value" aria-label="Cargando saldo" />
          ) : (
            balanceText
          )}
        </div>

        <div className="kpi-card__meta">
          {selectedAccount ? (
            <>
              {selectedAccount.holderName} ·{' '}
              <span className="mono">{formatIban(selectedAccount.accountNumber)}</span>
            </>
          ) : (
            <>
              Cuenta consultada: <span className="mono">{accountNumber}</span>
            </>
          )}
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-card__top">
          <span className="kpi-card__label">
            <ArrowLeftRight size={14} aria-hidden="true" />
            Total de movimientos
          </span>
          <span className="badge badge--neutral">ASO / APX</span>
        </div>

        <div className="kpi-card__value tabular-nums">{movementsTotal}</div>

        <div className="kpi-card__meta">
          <span className="text-positive">{creditCount} ingresos</span> ·{' '}
          <span className="text-negative">{debitCount} cargos</span> en la consulta actual
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-card__top">
          <span className="kpi-card__label">
            <Activity size={14} aria-hidden="true" />
            Estado del backend
          </span>
          <button
            type="button"
            className="btn-link"
            onClick={onCheckHealth}
            title="Comprobar conectividad con Spring Boot"
          >
            <RefreshCw size={12} className={backendChecking ? 'icon-spin' : ''} />
            Comprobar
          </button>
        </div>

        <div className="kpi-card__value kpi-card__value--status">
          <span className={statusBadgeClass}>
            <span
              className={`dot ${
                backendOnline ? 'dot--online' : backendChecking ? 'dot--checking' : 'dot--offline'
              }`}
            />
            {statusLabel}
          </span>
        </div>

        <div className="kpi-card__meta">
          {lastSyncAt ? (
            <>Última sincronización: {formatDateTime(lastSyncAt)}</>
          ) : (
            <>
              Spring Boot CoreBank (<code>/api/v1</code>)
            </>
          )}
        </div>
      </article>
    </div>
  );
}
