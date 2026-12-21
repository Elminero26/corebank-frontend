import {
  ArrowRight,
  ArrowUpRight,
  FileSpreadsheet,
  Play,
  PlusCircle,
  Send,
} from 'lucide-react';
import { AccountCard } from '../components/AccountCard.jsx';
import { ROUTES } from '../hooks/useHashRoute.js';
import {
  FALLBACK_SEED_ACCOUNTS,
  MOVEMENT_STATUS_LABELS,
  MOVEMENT_TYPE_LABELS,
} from '../utils/constants.js';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters.js';

export function DashboardView({
  accounts,
  accountNumber,
  movements,
  loadingMovements,
  batchSummary,
  runningBatch,
  onSelectAccount,
  onNavigate,
  onRunBatchQuick,
}) {
  const displayAccounts = accounts.length > 0 ? accounts : FALLBACK_SEED_ACCOUNTS;
  const recentMovements = movements.slice(0, 5);

  const batchTotal = batchSummary
    ? batchSummary.conciledCount + batchSummary.duplicateCount + batchSummary.rejectedCount ||
      batchSummary.readCount + batchSummary.skipCount
    : null;

  return (
    <div className="dashboard">
      {/* Posición global de cuentas */}
      <section className="dashboard-block" aria-labelledby="accounts-heading">
        <div className="block-header">
          <div>
            <h2 id="accounts-heading" className="block-title">
              Cuentas bancarias
            </h2>
            <p className="block-subtitle">
              Selecciona una cuenta para consultar su saldo y operar en tiempo real
            </p>
          </div>
          <div className="quick-actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onNavigate(ROUTES.TRANSFERS)}
            >
              <Send size={14} />
              Transferir entre cuentas
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onNavigate(ROUTES.ONLINE)}
            >
              <PlusCircle size={15} />
              Nueva transacción
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onNavigate(ROUTES.BATCH)}
            >
              <FileSpreadsheet size={15} />
              Conciliación Batch
            </button>
          </div>
        </div>

        <div className="accounts-grid">
          {displayAccounts.map((acc) => (
            <AccountCard
              key={acc.accountNumber}
              account={acc}
              isSelected={acc.accountNumber === accountNumber}
              onSelect={onSelectAccount}
            />
          ))}
        </div>
      </section>

      {/* Actividad reciente + Resumen del último Job Batch */}
      <div className="dashboard-split">
        <article className="card card--table">
          <div className="card__header">
            <div>
              <h3 className="card__title">Últimos movimientos</h3>
              <p className="card__subtitle">
                Actividad reciente de <span className="mono">{accountNumber}</span>
              </p>
            </div>
            <button
              type="button"
              className="btn-link btn-link--icon"
              onClick={() => onNavigate(ROUTES.ONLINE)}
            >
              Ver todos
              <ArrowRight size={14} />
            </button>
          </div>

          <div className="card__body card__body--flush">
            {loadingMovements && recentMovements.length === 0 ? (
              <div className="table-state table-state--muted">
                <span className="spinner spinner--dark" aria-hidden="true" />
                <span>Cargando actividad reciente...</span>
              </div>
            ) : recentMovements.length === 0 ? (
              <div className="table-state table-state--muted">
                <p className="empty-title">Sin movimientos todavía</p>
                <p className="empty-subtitle">
                  Registra una operación online en ASO/APX o ejecuta el lote Batch para ver
                  movimientos contabilizados aquí.
                </p>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => onNavigate(ROUTES.ONLINE)}
                >
                  Registrar primer movimiento
                </button>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Concepto</th>
                      <th>Tipo</th>
                      <th className="col-right">Importe</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentMovements.map((mov) => {
                      const isCredit = mov.movementType === 'CREDIT';
                      return (
                        <tr key={mov.movementId}>
                          <td className="col-date tabular-nums">
                            {formatDate(mov.operationDate)}
                          </td>
                          <td>
                            <div className="cell-primary">{mov.concept}</div>
                            <div className="cell-secondary mono">{mov.channel}</div>
                          </td>
                          <td>
                            <span className={`badge ${isCredit ? 'badge--credit' : 'badge--debit'}`}>
                              {MOVEMENT_TYPE_LABELS[mov.movementType] || mov.movementType}
                            </span>
                          </td>
                          <td className="col-right tabular-nums">
                            <span
                              className={`cell-amount ${
                                isCredit ? 'text-positive' : 'text-negative'
                              }`}
                            >
                              {isCredit ? '+' : '−'}
                              {formatCurrency(mov.amount, mov.currency)}
                            </span>
                          </td>
                          <td>
                            <span
                              className={`badge badge--status-${String(
                                mov.status || ''
                              ).toLowerCase()}`}
                            >
                              {MOVEMENT_STATUS_LABELS[mov.status] || mov.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </article>

        <article className="card batch-summary-card">
          <div className="card__header">
            <div>
              <h3 className="card__title">Conciliación Batch (LRBA)</h3>
              <p className="card__subtitle">Estado de la última ejecución en esta sesión</p>
            </div>
            <button
              type="button"
              className="btn-link btn-link--icon"
              onClick={() => onNavigate(ROUTES.BATCH)}
            >
              Abrir panel
              <ArrowUpRight size={14} />
            </button>
          </div>

          <div className="card__body batch-summary-card__body">
            {batchSummary ? (
              <>
                <div className="batch-summary-card__status">
                  <span
                    className={`badge ${
                      batchSummary.status === 'COMPLETED'
                        ? 'badge--credit'
                        : batchSummary.status === 'FAILED'
                          ? 'badge--debit'
                          : 'badge--neutral'
                    }`}
                  >
                    {batchSummary.status}
                  </span>
                  <span className="mono">
                    Job #{batchSummary.jobExecutionId} · {batchSummary.jobName}
                  </span>
                </div>

                <div className="mini-metrics">
                  <div className="mini-metric">
                    <span className="mini-metric__label">OK</span>
                    <span className="mini-metric__value text-positive tabular-nums">
                      {batchSummary.conciledCount}
                    </span>
                  </div>
                  <div className="mini-metric">
                    <span className="mini-metric__label">KO</span>
                    <span className="mini-metric__value text-negative tabular-nums">
                      {batchSummary.rejectedCount}
                    </span>
                  </div>
                  <div className="mini-metric">
                    <span className="mini-metric__label">Saltados</span>
                    <span className="mini-metric__value tabular-nums">
                      {batchSummary.skipCount}
                    </span>
                  </div>
                </div>

                <p className="batch-summary-card__meta">
                  Total lote: <strong>{batchTotal}</strong> · Duplicados:{' '}
                  <strong>{batchSummary.duplicateCount}</strong> ·{' '}
                  {formatDateTime(batchSummary.finishedAt || batchSummary.startedAt)}
                </p>

                <button
                  type="button"
                  className="btn btn--secondary btn--full"
                  onClick={() => onNavigate(ROUTES.BATCH)}
                >
                  Inspeccionar error_report.csv y auditoría
                </button>
              </>
            ) : (
              <div className="batch-summary-card__empty">
                <p className="empty-title">Sin ejecuciones Batch en esta sesión</p>
                <p className="empty-subtitle">
                  Lanza <code>reconciliationJob</code> sobre el CSV de muestra para conciliar
                  movimientos, actualizar saldos y revisar <code>error_report.csv</code>.
                </p>
                <button
                  type="button"
                  className="btn btn--primary btn--full"
                  disabled={runningBatch}
                  onClick={async () => {
                    await onRunBatchQuick();
                    onNavigate(ROUTES.BATCH);
                  }}
                >
                  {runningBatch ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Ejecutando Job...
                    </>
                  ) : (
                    <>
                      <Play size={15} fill="currentColor" />
                      Ejecutar Job de Conciliación
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
