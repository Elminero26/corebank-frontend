import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  FlaskConical,
  History,
  Play,
  Search,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import { MovementDetailModal } from '../components/MovementDetailModal.jsx';
import { DEFAULT_BATCH_RESOURCE, RECONCILIATION_STATUS_LABELS } from '../utils/constants.js';
import {
  formatCurrency,
  formatDateTime,
  parseErrorReportCsv,
} from '../utils/formatters.js';

const INCIDENT_PHASES = [
  { key: 'ALL', label: 'Todas las fases' },
  { key: 'SKIP_READ', label: 'SKIP_READ' },
  { key: 'SKIP_PROCESS', label: 'SKIP_PROCESS' },
  { key: 'BUSINESS_REJECTED', label: 'BUSINESS_REJECTED' },
];

const AUDIT_STATUSES = [
  { key: 'ALL', label: 'Todos' },
  { key: 'CONCILED', label: 'Conciliados (OK)' },
  { key: 'DUPLICATE', label: 'Duplicados' },
  { key: 'REJECTED', label: 'Rechazados (KO)' },
];

function getPhaseBadgeClass(phase) {
  const normalized = String(phase || '').toUpperCase();
  if (normalized === 'SKIP_READ' || normalized === 'SKIP_PROCESS') return 'badge--debit';
  if (normalized === 'BUSINESS_REJECTED') return 'badge--warning';
  return 'badge--neutral';
}

function computeDurationLabel(startedAt, finishedAt) {
  if (!startedAt || !finishedAt) return null;
  const start = new Date(startedAt).getTime();
  const end = new Date(finishedAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  const diffMs = end - start;
  if (diffMs < 1000) return `${diffMs} ms`;
  return `${(diffMs / 1000).toFixed(2)} s`;
}

function getConsoleLineClass(line, index) {
  if (index === 0) return 'console-line--header';
  if (line.includes('SKIP_READ') || line.includes('SKIP_PROCESS')) return 'console-line--skip';
  if (line.includes('BUSINESS_REJECTED')) return 'console-line--rejected';
  return '';
}

export function BatchReconciliationView({
  batchInputResource,
  onChangeBatchInputResource,
  runningBatch,
  loadingBatchDetail,
  batchError,
  onDismissBatchError,
  batchSummary,
  batchHistory,
  batchRecords,
  batchErrorReportCsv,
  onRunBatch,
  onLoadBatchExecution,
}) {
  const [activeTab, setActiveTab] = useState('incidents');
  const [incidentPhaseFilter, setIncidentPhaseFilter] = useState('ALL');
  const [incidentSearch, setIncidentSearch] = useState('');
  const [auditStatusFilter, setAuditStatusFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [lookupJobId, setLookupJobId] = useState('');
  const [copiedCsv, setCopiedCsv] = useState(false);
  const [selectedMovementId, setSelectedMovementId] = useState(null);

  const parsedCsv = useMemo(
    () => parseErrorReportCsv(batchErrorReportCsv),
    [batchErrorReportCsv]
  );

  // Filtrado de incidencias error_report.csv
  const filteredIncidents = useMemo(() => {
    const q = incidentSearch.trim().toLowerCase();
    return parsedCsv.rows.filter((row) => {
      if (incidentPhaseFilter !== 'ALL' && String(row.phase || '').toUpperCase() !== incidentPhaseFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(row.reference || '').toLowerCase().includes(q) ||
        String(row.accountNumber || '').toLowerCase().includes(q) ||
        String(row.errorType || '').toLowerCase().includes(q) ||
        String(row.reason || '').toLowerCase().includes(q) ||
        String(row.rawInput || '').toLowerCase().includes(q)
      );
    });
  }, [parsedCsv.rows, incidentPhaseFilter, incidentSearch]);

  // Filtrado de auditoría completa reconciliation_records
  const filteredAuditRecords = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return batchRecords.filter((rec) => {
      if (auditStatusFilter !== 'ALL' && rec.status !== auditStatusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(rec.reference || '').toLowerCase().includes(q) ||
        String(rec.accountNumber || '').toLowerCase().includes(q) ||
        String(rec.reason || '').toLowerCase().includes(q) ||
        String(rec.movementId || '').toLowerCase().includes(q)
      );
    });
  }, [batchRecords, auditStatusFilter, auditSearch]);

  // Contadores exactos OK / KO / Saltados / Duplicados / Total
  const okCount = batchSummary ? batchSummary.conciledCount : null;
  const koCount = batchSummary ? batchSummary.rejectedCount : null;
  const skipCount = batchSummary ? batchSummary.skipCount : null;
  const dupCount = batchSummary ? batchSummary.duplicateCount : null;
  const totalRows = batchSummary
    ? batchSummary.conciledCount + batchSummary.duplicateCount + batchSummary.rejectedCount ||
      batchSummary.readCount + batchSummary.skipCount
    : null;
  const businessRejectedCount =
    batchSummary ? Math.max(0, batchSummary.rejectedCount - batchSummary.skipCount) : 0;

  const isIdempotentRun =
    batchSummary &&
    batchSummary.status === 'COMPLETED' &&
    batchSummary.conciledCount === 0 &&
    batchSummary.duplicateCount > 0;

  const durationLabel = batchSummary
    ? computeDurationLabel(batchSummary.startedAt, batchSummary.finishedAt)
    : null;

  const jobStatusClass =
    batchSummary?.status === 'COMPLETED'
      ? 'badge--credit'
      : batchSummary?.status === 'FAILED'
        ? 'badge--debit'
        : 'badge--neutral';

  // Porcentajes para la barra visual de distribución del lote
  const pctOk = totalRows ? Math.round((okCount / totalRows) * 100) : 0;
  const pctDup = totalRows ? Math.round((dupCount / totalRows) * 100) : 0;
  const pctKo = totalRows ? Math.max(0, 100 - pctOk - pctDup) : 0;

  const consoleLines = useMemo(() => {
    const raw = batchErrorReportCsv?.trim();
    if (!raw) return ['# Sin salida disponible en error_report.csv'];
    return raw.split(/\r?\n/);
  }, [batchErrorReportCsv]);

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

  const handleCopyCsv = async () => {
    if (!batchErrorReportCsv) return;
    try {
      await navigator.clipboard.writeText(batchErrorReportCsv);
      setCopiedCsv(true);
      window.setTimeout(() => setCopiedCsv(false), 1800);
    } catch {
      // Fallback silencioso
    }
  };

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    if (!lookupJobId.trim() || !onLoadBatchExecution) return;
    onLoadBatchExecution(lookupJobId.trim());
  };

  const isBusy = runningBatch || loadingBatchDetail;

  return (
    <section className="module-section" aria-label="Panel de Control de Conciliación Batch LRBA">
      {/* Panel de Control y Ejecución del Job */}
      <article className="card batch-controls">
        <div className="batch-controls__top">
          <div className="demo-presets demo-presets--inline">
            <span className="demo-presets__label">
              <FlaskConical size={13} aria-hidden="true" />
              Escenarios Batch:
            </span>
            <div className="demo-presets__chips">
              <button
                type="button"
                className="preset-chip preset-chip--ok"
                onClick={() => {
                  if (batchError && onDismissBatchError) onDismissBatchError();
                  onChangeBatchInputResource(DEFAULT_BATCH_RESOURCE);
                }}
              >
                CSV Muestra (14 filas)
              </button>
              <button
                type="button"
                className="preset-chip preset-chip--warn"
                onClick={() => {
                  if (batchError && onDismissBatchError) onDismissBatchError();
                  onChangeBatchInputResource('classpath:batch/no-existe.csv');
                }}
              >
                Test 400 CSV inexistente
              </button>
              <button
                type="button"
                className="preset-chip preset-chip--warn"
                onClick={() => {
                  setLookupJobId('999');
                  onLoadBatchExecution('999');
                }}
              >
                Test 404 Job #999
              </button>
            </div>
          </div>

          <form className="batch-lookup" onSubmit={handleLookupSubmit} noValidate>
            <label className="sr-only" htmlFor="jobExecutionLookupInput">
              Consultar ejecución por ID
            </label>
            <input
              id="jobExecutionLookupInput"
              type="number"
              min="1"
              className="input input--sm input--mono batch-lookup__input"
              value={lookupJobId}
              onChange={(e) => setLookupJobId(e.target.value)}
              placeholder="Job ID (ej. 1)"
            />
            <button
              type="submit"
              className="btn btn--secondary btn--sm"
              disabled={isBusy || !lookupJobId.trim()}
            >
              <Search size={13} />
              Consultar ID
            </button>
          </form>
        </div>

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
              disabled={isBusy}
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

        {/* Historial de ejecuciones de la sesión para comparar idempotencia */}
        {batchHistory.length > 0 && (
          <div className="batch-history">
            <span className="batch-history__label">
              <History size={13} aria-hidden="true" />
              Ejecuciones en sesión:
            </span>
            <div className="batch-history__chips">
              {batchHistory.map((item) => {
                const isActive = batchSummary?.jobExecutionId === item.jobExecutionId;
                return (
                  <button
                    key={item.jobExecutionId}
                    type="button"
                    className={`history-chip ${isActive ? 'is-active' : ''}`}
                    onClick={() => onLoadBatchExecution(item.jobExecutionId)}
                    disabled={isBusy}
                  >
                    <span className="mono">#{item.jobExecutionId}</span>
                    <span
                      className={`dot ${
                        item.status === 'COMPLETED' ? 'dot--online' : 'dot--offline'
                      }`}
                    />
                    <span className="tabular-nums">
                      {item.conciledCount} OK · {item.duplicateCount} Dup · {item.rejectedCount} KO
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {batchError && (
          <div style={{ marginTop: '1rem' }}>
            <ErrorAlert
              error={batchError}
              onDismiss={onDismissBatchError}
              actionLabel={
                batchError.code === 'LRBA_INVALID_BATCH_INPUT'
                  ? 'Restaurar CSV de muestra'
                  : batchError.code === 'LRBA_JOB_EXECUTION_NOT_FOUND'
                    ? 'Ejecutar nuevo Job'
                    : 'Reintentar Job'
              }
              onAction={() => {
                if (batchError.code === 'LRBA_INVALID_BATCH_INPUT') {
                  onChangeBatchInputResource('');
                  if (onDismissBatchError) onDismissBatchError();
                } else {
                  if (onDismissBatchError) onDismissBatchError();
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
              {durationLabel && (
                <span className="batch-duration">
                  <Clock size={12} aria-hidden="true" />
                  {durationLabel}
                </span>
              )}
              <span>
                Chunks: <strong>{batchSummary.commitCount}</strong>
              </span>
              <span>
                Leídos/Escritos:{' '}
                <strong>
                  {batchSummary.readCount}/{batchSummary.writeCount}
                </strong>
              </span>
              <span>{formatDateTime(batchSummary.finishedAt || batchSummary.startedAt)}</span>
            </div>
          </div>
        )}

        {isIdempotentRun && (
          <div className="idempotency-banner" role="status">
            <ShieldCheck size={16} aria-hidden="true" />
            <span>
              <strong>Idempotencia verificada:</strong> esta re-ejecución detectó{' '}
              <strong>{batchSummary.duplicateCount} registros duplicados</strong> ya conciliados
              previamente y contabilizó <strong>0 movimientos nuevos</strong>, protegiendo los
              saldos de las cuentas.
            </span>
          </div>
        )}
      </article>

      {/* 4 Tarjetas de Métricas del Lote: OK / KO / Saltados / Total */}
      <div className="batch-metrics-grid">
        <article className="kpi-card kpi-card--accent-ok">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Procesados OK</span>
            <span className="badge badge--credit">CONCILED</span>
          </div>
          <div className="kpi-card__value text-positive tabular-nums">
            {okCount !== null ? okCount : '—'}
          </div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Contabilizados en APX · Chunks: ${batchSummary.commitCount}`
              : 'Movimientos válidos conciliados en core'}
          </div>
        </article>

        <article className="kpi-card kpi-card--accent-warn">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Rechazados (KO)</span>
            <span className="badge badge--debit">REJECTED</span>
          </div>
          <div className="kpi-card__value text-negative tabular-nums">
            {koCount !== null ? koCount : '—'}
          </div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Negocio APX: ${businessRejectedCount} · Corruptos: ${batchSummary.skipCount}`
              : 'Incidencias volcadas en error_report.csv'}
          </div>
        </article>

        <article className="kpi-card kpi-card--accent-skip">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Saltados (Skip)</span>
            <span className="badge badge--warning">SKIP POLICY</span>
          </div>
          <div className="kpi-card__value tabular-nums">
            {skipCount !== null ? skipCount : '—'}
          </div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Registros corruptos omitidos (SKIP_READ + SKIP_PROCESS)`
              : 'Tolerancia a fallos de Spring Batch'}
          </div>
        </article>

        <article className="kpi-card">
          <div className="kpi-card__top">
            <span className="kpi-card__label">Total Lote</span>
            <span className="badge badge--neutral">
              {dupCount !== null ? `${dupCount} duplicados` : 'LOTE CSV'}
            </span>
          </div>
          <div className="kpi-card__value tabular-nums">
            {totalRows !== null ? totalRows : '—'}
          </div>
          <div className="kpi-card__meta">
            {batchSummary
              ? `Leídos: ${batchSummary.readCount} · Incidencias CSV: ${parsedCsv.rows.length}`
              : 'Total de líneas evaluadas en el CSV'}
          </div>
        </article>
      </div>

      {/* Barra visual de distribución proporcional del lote */}
      {batchSummary && totalRows > 0 && (
        <article className="card batch-distribution">
          <div className="batch-distribution__header">
            <span className="batch-distribution__title">Distribución del resultado del lote</span>
            <div className="batch-distribution__legend tabular-nums">
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--ok" />
                OK: <strong>{okCount}</strong> ({pctOk}%)
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--dup" />
                Duplicados: <strong>{dupCount}</strong> ({pctDup}%)
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-swatch--ko" />
                KO / Incidencias: <strong>{koCount}</strong> ({pctKo}%)
              </span>
            </div>
          </div>

          <div
            className="distribution-bar"
            role="img"
            aria-label={`Distribución del lote: ${pctOk}% OK, ${pctDup}% duplicados, ${pctKo}% rechazados`}
          >
            {pctOk > 0 && (
              <div className="distribution-bar__seg distribution-bar__seg--ok" style={{ width: `${pctOk}%` }} />
            )}
            {pctDup > 0 && (
              <div className="distribution-bar__seg distribution-bar__seg--dup" style={{ width: `${pctDup}%` }} />
            )}
            {pctKo > 0 && (
              <div className="distribution-bar__seg distribution-bar__seg--ko" style={{ width: `${pctKo}%` }} />
            )}
          </div>
        </article>
      )}

      {/* Visor con pestañas: Incidencias error_report.csv / Consola CSV / Auditoría completa */}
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
            <div className="table-toolbar">
              <button type="button" className="btn btn--secondary btn--sm" onClick={handleCopyCsv}>
                {copiedCsv ? <Check size={14} /> : <Copy size={14} />}
                {copiedCsv ? 'CSV copiado' : 'Copiar CSV'}
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleDownloadCsv}
              >
                <Download size={14} />
                Descargar error_report.csv
              </button>
            </div>
          )}
        </div>

        {/* Filtros contextuales para Incidencias */}
        {batchSummary && !isBusy && activeTab === 'incidents' && parsedCsv.rows.length > 0 && (
          <div className="subtoolbar">
            <div className="filter-pills" role="group" aria-label="Filtrar incidencias por fase">
              {INCIDENT_PHASES.map((phase) => {
                const count =
                  phase.key === 'ALL'
                    ? parsedCsv.rows.length
                    : parsedCsv.rows.filter(
                        (r) => String(r.phase || '').toUpperCase() === phase.key
                      ).length;
                return (
                  <button
                    key={phase.key}
                    type="button"
                    className={`filter-pill ${incidentPhaseFilter === phase.key ? 'is-active' : ''}`}
                    onClick={() => setIncidentPhaseFilter(phase.key)}
                  >
                    {phase.label} <span className="filter-pill__count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="search-box">
              <Search size={14} className="search-box__icon" aria-hidden="true" />
              <input
                type="text"
                className="input input--sm search-box__input"
                value={incidentSearch}
                onChange={(e) => setIncidentSearch(e.target.value)}
                placeholder="Buscar ref, cuenta o error..."
                aria-label="Buscar en incidencias"
              />
            </div>
          </div>
        )}

        {/* Filtros contextuales para Auditoría */}
        {batchSummary && !isBusy && activeTab === 'audit' && batchRecords.length > 0 && (
          <div className="subtoolbar">
            <div className="filter-pills" role="group" aria-label="Filtrar auditoría por estado">
              {AUDIT_STATUSES.map((st) => {
                const count =
                  st.key === 'ALL'
                    ? batchRecords.length
                    : batchRecords.filter((r) => r.status === st.key).length;
                return (
                  <button
                    key={st.key}
                    type="button"
                    className={`filter-pill ${auditStatusFilter === st.key ? 'is-active' : ''}`}
                    onClick={() => setAuditStatusFilter(st.key)}
                  >
                    {st.label} <span className="filter-pill__count">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="search-box">
              <Search size={14} className="search-box__icon" aria-hidden="true" />
              <input
                type="text"
                className="input input--sm search-box__input"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Buscar ref, cuenta o MOV..."
                aria-label="Buscar en auditoría"
              />
            </div>
          </div>
        )}

        <div className="card__body card__body--flush">
          {!batchSummary && !isBusy ? (
            <div className="table-state table-state--muted">
              <p className="empty-title">Aún no se ha ejecutado ningún lote en esta sesión</p>
              <p className="empty-subtitle">
                Pulsa <strong>&ldquo;Ejecutar Job de Conciliación&rdquo;</strong> para lanzar{' '}
                <code>reconciliationJob</code> sobre <code>{DEFAULT_BATCH_RESOURCE}</code>, ver las
                métricas OK / KO / Saltados, inspeccionar <code>error_report.csv</code> y actualizar
                saldos automáticamente.
              </p>
            </div>
          ) : isBusy ? (
            <div className="table-state table-state--muted">
              <span className="spinner spinner--dark" aria-hidden="true" />
              <span>
                {runningBatch ? (
                  <>
                    Ejecutando chunks de Spring Batch y generando <code>error_report.csv</code>...
                  </>
                ) : (
                  'Cargando detalle de ejecución desde Spring Batch...'
                )}
              </span>
            </div>
          ) : activeTab === 'incidents' ? (
            filteredIncidents.length === 0 ? (
              <div className="table-state table-state--muted">
                <CheckCircle2 size={22} className="text-positive" aria-hidden="true" />
                <p className="empty-title">
                  {parsedCsv.rows.length === 0
                    ? 'Sin incidencias registradas en error_report.csv'
                    : 'Ninguna incidencia coincide con el filtro activo'}
                </p>
                <p className="empty-subtitle">
                  {parsedCsv.rows.length === 0
                    ? 'Todos los registros del lote se procesaron sin errores ni skips.'
                    : 'Prueba a seleccionar "Todas las fases" o limpiar el buscador.'}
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
                    {filteredIncidents.map((row, idx) => (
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
              <div className="console-box__lines" role="region" aria-label="Contenido raw CSV">
                {consoleLines.map((line, idx) => (
                  <div key={idx} className={`console-line ${getConsoleLineClass(line, idx)}`}>
                    <span className="console-line__num tabular-nums">{idx + 1}</span>
                    <span className="console-line__text">{line}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : filteredAuditRecords.length === 0 ? (
            <div className="table-state table-state--muted">
              <p className="empty-title">
                {batchRecords.length === 0
                  ? 'Sin registros de auditoría disponibles'
                  : 'Ningún registro coincide con el filtro de auditoría'}
              </p>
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
                    <th>Detalle / Trazabilidad APX</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAuditRecords.map((rec) => {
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
                            <div className="cell-secondary">
                              <button
                                type="button"
                                className="btn-link mono"
                                onClick={() => setSelectedMovementId(rec.movementId)}
                                title="Abrir recibo real del movimiento (GET /api/v1/movements/{id})"
                              >
                                <Eye size={12} aria-hidden="true" />
                                {rec.movementId}
                              </button>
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

      {/* Modal de detalle APX enlazado desde filas CONCILED de la auditoría Batch */}
      <MovementDetailModal
        movementId={selectedMovementId}
        onClose={() => setSelectedMovementId(null)}
      />
    </section>
  );
}
