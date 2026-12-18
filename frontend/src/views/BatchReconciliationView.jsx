import { useMemo, useState } from 'react';
import { Download, Play, Terminal } from 'lucide-react';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import { DEFAULT_BATCH_RESOURCE, RECONCILIATION_STATUS_LABELS } from '../utils/constants.js';
import {
  formatCurrency,
  formatDateTime,
  parseErrorReportCsv,
} from '../utils/formatters.js';

function getPhaseBadgeClass(phase) {
  const normalized = String(phase || '').toUpperCase();
  if (normalized === 'SKIP_READ' || normalized === 'SKIP_PROCESS') return 'badge--debit';
  if (normalized === 'BUSINESS_REJECTED') return 'badge--warning';
  return 'badge--neutral';
}

export function BatchReconciliationView({
  batchInputResource,
  onChangeBatchInputResource,
  runningBatch,
  batchError,
  onDismissBatchError,
  batchSummary,
  batchRecords,
  batchErrorReportCsv,
  onRunBatch,
}) {
  const [activeTab, setActiveTab] = useState('incidents');

  const parsedCsv = useMemo(
    () => parseErrorReportCsv(batchErrorReportCsv),
    [batchErrorReportCsv]
  );

  const processedOk = batchSummary ? batchSummary.conciledCount : '—';
  const skippedOrError = batchSummary ? batchSummary.skipCount : '—';
  const totalRows = batchSummary
    ? batchSummary.conciledCount + batchSummary.duplicateCount + batchSummary.rejectedCount ||
      batchSummary.readCount + batchSummary.skipCount
    : '—';

  const jobStatusClass =
    batchSummary?.status === 'COMPLETED'
      ? 'badge--credit'
      : batchSummary?.status === 'FAILED'
        ? 'badge--debit'
        : 'badge--neutral';

  const handleDownloadCsv = () => {
    if (!batchErrorReportCsv) return;
    const blob = new Blob([batchErrorReportCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const execSuffix = batchSummary?.jobExecutionId ? `_exec_${batchSummary.jobExecutionId}` : '';
    link.href = url;
    link.download = `error_report${execSuffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <section className="module-section" aria-label="Conciliación Batch LRBA">
      {/* Control de ejecución del Job */}
      <article className="card batch-controls">
        <div className="batch-controls__inner">
          <div className="batch-controls__input">
            <label className="field-label" htmlFor="batchResourceInput">
              Recurso CSV de entrada{' '}
              <span className="label-optional">(vacío = CSV de muestra por defecto)</span>
            </label>
            <input
              id="batchResourceInput"
              type="text"
              className={`input input--mono ${
                batchError?.code === 'LRBA_INVALID_BATCH_INPUT' ? 'input--invalid' : ''
              }`}
              value={batchInputResource}
              onChange={(e) => {
                if (batchError && onDismissBatchError) onDismissBatchError();
                onChangeBatchInputResource(e.target.value);
              }}
              placeholder={DEFAULT_BATCH_RESOURCE}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={batchError?.code === 'LRBA_INVALID_BATCH_INPUT'}
            />
          </div>

          <div className="batch-controls__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={onRunBatch}
              disabled={runningBatch}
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
        </div>

        {batchError && (
          <div style={{ marginTop: '1rem' }}>
            <ErrorAlert
              error={batchError}
              onDismiss={onDismissBatchError}
              actionLabel={
                batchError.code === 'LRBA_INVALID_BATCH_INPUT'
                  ? 'Restaurar CSV de muestra'
                  : 'Reintentar Job'
              }
              onAction={() => {
                if (batchError.code === 'LRBA_INVALID_BATCH_INPUT') {
                  onChangeBatchInputResource('');
                  if (onDismissBatchError) onDismissBatchError();
                } else {
                  onRunBatch();
                }
              }}
            />
          </div>
        )}

        {batchSummary && (
          <div className="batch-run-banner">
            <div className="batch-run-banner__left">
              <span className={`badge ${jobStatusClass}`}>{batchSummary.status}</span>
              <span className="mono">
                Job #{batchSummary.jobExecutionId} · {batchSummary.jobName}
              </span>
              <span className="batch-run-banner__sep">·</span>
              <span className="mono">{batchSummary.inputResource}</span>
            </div>
            <div className="batch-run-banner__right tabular-nums">
              Chunks (commits): <strong>{batchSummary.commitCount}</strong> · Finalizado:{' '}
              {formatDateTime(batchSummary.finishedAt || batchSummary.startedAt)}
            </div>
          </div>
        )}
      </article>

      {/* 3 tarjetas de métricas del lote */}
      <div className="kpi-grid">
        <article className="kpi-card kpi-card--accent-ok">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Procesados OK</span>
            <span className="badge badge--credit">CONCILED</span>
          </div>
          <div className="kpi-card__value tabular-nums">{processedOk}</div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Escritos: ${batchSummary.writeCount} · Duplicados omitidos: ${batchSummary.duplicateCount}`
              : 'Ejecuta el Job para ver registros conciliados'}
          </div>
        </article>

        <article className="kpi-card kpi-card--accent-warn">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Omitidos / Error (Skip)</span>
            <span className="badge badge--debit">SKIP POLICY</span>
          </div>
          <div className="kpi-card__value tabular-nums">{skippedOrError}</div>
          <div className="kpi-card__meta">
            {batchSummary ? (
              <>
                Rechazos totales (corruptos + negocio APX):{' '}
                <strong>{batchSummary.rejectedCount}</strong>
              </>
            ) : (
              'Registros corruptos saltados por SkipPolicy'
            )}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Total</span>
            <span className="badge badge--neutral">LOTE CSV</span>
          </div>
          <div className="kpi-card__value tabular-nums">{totalRows}</div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Leídos: ${batchSummary.readCount} · Incidencias en CSV: ${parsedCsv.rows.length}`
              : 'Total de registros evaluados en el fichero CSV'}
          </div>
        </article>
      </div>

      {/* Tabla / Consola visual error_report.csv y Auditoría */}
      <article className="card card--table">
        <div className="card__header card__header--wrap">
          <div className="subtabs" role="tablist" aria-label="Vistas de resultado Batch">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'incidents'}
              className={`subtab ${activeTab === 'incidents' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('incidents')}
            >
              Incidencias (<code>error_report.csv</code>)
              {batchSummary && <span className="subtab__count">{parsedCsv.rows.length}</span>}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'console'}
              className={`subtab ${activeTab === 'console' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('console')}
            >
              <Terminal size={14} aria-hidden="true" />
              Consola CSV
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'audit'}
              className={`subtab ${activeTab === 'audit' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('audit')}
            >
              Auditoría completa
              {batchRecords.length > 0 && (
                <span className="subtab__count">{batchRecords.length}</span>
              )}
            </button>
          </div>

          {batchErrorReportCsv && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={handleDownloadCsv}>
              <Download size={14} />
              Descargar error_report.csv
            </button>
          )}
        </div>

        <div className="card__body card__body--flush">
          {!batchSummary && !runningBatch ? (
            <div className="table-state table-state--muted">
              <p className="empty-title">Aún no se ha ejecutado ningún lote en esta sesión</p>
              <p className="empty-subtitle">
                Pulsa <strong>&ldquo;Ejecutar Job de Conciliación&rdquo;</strong> para lanzar{' '}
                <code>reconciliationJob</code> sobre <code>{DEFAULT_BATCH_RESOURCE}</code>, generar{' '}
                <code>error_report.csv</code> y actualizar los saldos automáticamente.
              </p>
            </div>
          ) : runningBatch ? (
            <div className="table-state table-state--muted">
              <span className="spinner spinner--dark" aria-hidden="true" />
              <span>
                Ejecutando chunks de Spring Batch y generando <code>error_report.csv</code>...
              </span>
            </div>
          ) : activeTab === 'incidents' ? (
            parsedCsv.rows.length === 0 ? (
              <div className="table-state table-state--muted">
                <p className="empty-title">Sin incidencias registradas en error_report.csv</p>
                <p className="empty-subtitle">
                  Todos los registros del lote se procesaron sin errores ni skips.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table data-table--compact">
                  <thead>
                    <tr>
                      <th>Fase</th>
                      <th>Línea</th>
                      <th>Referencia</th>
                      <th>Cuenta</th>
                      <th>Tipo de Error</th>
                      <th>Motivo / Entrada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedCsv.rows.map((row, idx) => (
                      <tr key={`${row.lineNumber || idx}-${row.reference || idx}`}>
                        <td>
                          <span className={`badge ${getPhaseBadgeClass(row.phase)}`}>
                            {row.phase || 'N/A'}
                          </span>
                        </td>
                        <td className="mono tabular-nums">{row.lineNumber || '—'}</td>
                        <td className="mono">{row.reference || '—'}</td>
                        <td className="mono">{row.accountNumber || '—'}</td>
                        <td>
                          <code className="error-tag">{row.errorType || 'ERROR'}</code>
                        </td>
                        <td>
                          <div className="cell-primary">{row.reason || '—'}</div>
                          {row.rawInput && (
                            <div className="cell-secondary mono raw-snippet" title={row.rawInput}>
                              {row.rawInput}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'console' ? (
            <div className="console-box">
              <div className="console-box__bar">
                <span className="mono">
                  error_report.csv
                  {batchSummary?.jobExecutionId ? ` · Execution #${batchSummary.jobExecutionId}` : ''}
                </span>
                {batchSummary?.errorReportPath && (
                  <span className="console-box__path mono" title={batchSummary.errorReportPath}>
                    {batchSummary.errorReportPath}
                  </span>
                )}
              </div>
              <pre className="console-box__pre">
                <code>
                  {batchErrorReportCsv?.trim() || '# Sin salida disponible en error_report.csv'}
                </code>
              </pre>
            </div>
          ) : batchRecords.length === 0 ? (
            <div className="table-state table-state--muted">
              <p className="empty-title">Sin registros de auditoría disponibles</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Referencia</th>
                    <th>Cuenta</th>
                    <th>Tipo</th>
                    <th className="col-right">Importe</th>
                    <th>Resultado</th>
                    <th>Detalle / Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {batchRecords.map((rec) => {
                    const statusKey = String(rec.status || '').toLowerCase();
                    return (
                      <tr key={rec.id}>
                        <td className="mono tabular-nums">{rec.id}</td>
                        <td className="mono">{rec.reference || '—'}</td>
                        <td className="mono">{rec.accountNumber || '—'}</td>
                        <td>
                          {rec.movementType === 'CREDIT' || rec.movementType === 'DEBIT' ? (
                            <span
                              className={`badge ${
                                rec.movementType === 'CREDIT' ? 'badge--credit' : 'badge--debit'
                              }`}
                            >
                              {rec.movementType}
                            </span>
                          ) : (
                            <span className="badge badge--neutral">{rec.movementType || 'N/A'}</span>
                          )}
                        </td>
                        <td className="col-right mono tabular-nums">
                          {rec.amount !== null && rec.amount !== undefined
                            ? formatCurrency(rec.amount, rec.currency)
                            : '—'}
                        </td>
                        <td>
                          <span className={`badge badge--recon-${statusKey}`}>
                            {RECONCILIATION_STATUS_LABELS[rec.status] || rec.status}
                          </span>
                        </td>
                        <td>
                          <div className="cell-primary">{rec.reason || '—'}</div>
                          {rec.movementId && (
                            <div className="cell-secondary mono">
                              Movimiento APX: {rec.movementId}
                            </div>
                          )}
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
    </section>
  );
}
