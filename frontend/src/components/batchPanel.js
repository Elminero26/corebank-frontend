import { DEFAULT_BATCH_RESOURCE, RECONCILIATION_STATUS_LABELS } from '../utils/constants.js';
import {
  escapeHtml,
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

function renderIncidentsTable(parsedCsv) {
  if (!parsedCsv.rows.length) {
    return `
      <div class="table-state table-state--muted">
        <p class="empty-title">Sin incidencias registradas en error_report.csv</p>
        <p class="empty-subtitle">Todos los registros del lote se procesaron sin errores ni skips.</p>
      </div>
    `;
  }

  return `
    <div class="table-wrap">
      <table class="data-table data-table--compact">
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
          ${parsedCsv.rows
            .map(
              (row) => `
            <tr>
              <td>
                <span class="badge ${getPhaseBadgeClass(row.phase)}">${escapeHtml(row.phase || 'N/A')}</span>
              </td>
              <td class="mono tabular-nums">${escapeHtml(row.lineNumber || '—')}</td>
              <td class="mono">${escapeHtml(row.reference || '—')}</td>
              <td class="mono">${escapeHtml(row.accountNumber || '—')}</td>
              <td><code class="error-tag">${escapeHtml(row.errorType || 'ERROR')}</code></td>
              <td>
                <div class="cell-primary">${escapeHtml(row.reason || '—')}</div>
                ${
                  row.rawInput
                    ? `<div class="cell-secondary mono raw-snippet" title="${escapeHtml(
                        row.rawInput
                      )}">${escapeHtml(row.rawInput)}</div>`
                    : ''
                }
              </td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderAuditTable(records) {
  if (!records || records.length === 0) {
    return `
      <div class="table-state table-state--muted">
        <p class="empty-title">Sin registros de auditoría disponibles</p>
        <p class="empty-subtitle">Ejecuta el Job para consultar el desglose completo en reconciliation_records.</p>
      </div>
    `;
  }

  return `
    <div class="table-wrap">
      <table class="data-table data-table--compact">
        <thead>
          <tr>
            <th>#</th>
            <th>Referencia</th>
            <th>Cuenta</th>
            <th>Tipo</th>
            <th class="col-right">Importe</th>
            <th>Resultado</th>
            <th>Detalle / Motivo</th>
          </tr>
        </thead>
        <tbody>
          ${records
            .map((rec) => {
              const statusKey = String(rec.status || '').toLowerCase();
              const statusLabel = RECONCILIATION_STATUS_LABELS[rec.status] || rec.status;
              return `
                <tr>
                  <td class="mono tabular-nums">${escapeHtml(rec.id)}</td>
                  <td class="mono">${escapeHtml(rec.reference || '—')}</td>
                  <td class="mono">${escapeHtml(rec.accountNumber || '—')}</td>
                  <td>
                    ${
                      rec.movementType === 'CREDIT' || rec.movementType === 'DEBIT'
                        ? `<span class="badge ${
                            rec.movementType === 'CREDIT' ? 'badge--credit' : 'badge--debit'
                          }">${escapeHtml(rec.movementType)}</span>`
                        : `<span class="badge badge--neutral">${escapeHtml(rec.movementType || 'N/A')}</span>`
                    }
                  </td>
                  <td class="col-right mono tabular-nums">
                    ${rec.amount !== null && rec.amount !== undefined ? escapeHtml(formatCurrency(rec.amount, rec.currency)) : '—'}
                  </td>
                  <td>
                    <span class="badge badge--recon-${escapeHtml(statusKey)}">${escapeHtml(statusLabel)}</span>
                  </td>
                  <td>
                    <div class="cell-primary">${escapeHtml(rec.reason || '—')}</div>
                    ${
                      rec.movementId
                        ? `<div class="cell-secondary mono">Movimiento APX: ${escapeHtml(rec.movementId)}</div>`
                        : ''
                    }
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderRawConsole(csvText, summary) {
  const safeText = csvText && csvText.trim() ? csvText.trim() : '# Sin salida disponible en error_report.csv';
  return `
    <div class="console-box">
      <div class="console-box__bar">
        <span class="mono">error_report.csv${
          summary?.jobExecutionId ? ` · Execution #${escapeHtml(summary.jobExecutionId)}` : ''
        }</span>
        ${
          summary?.errorReportPath
            ? `<span class="console-box__path mono" title="${escapeHtml(summary.errorReportPath)}">${escapeHtml(
                summary.errorReportPath
              )}</span>`
            : ''
        }
      </div>
      <pre class="console-box__pre"><code>${escapeHtml(safeText)}</code></pre>
    </div>
  `;
}

export function renderBatchPanel(state) {
  const summary = state.batchSummary;
  const parsedCsv = parseErrorReportCsv(state.batchErrorReportCsv);

  const processedOk = summary ? summary.conciledCount : '—';
  const skippedOrError = summary ? summary.skipCount : '—';
  const totalRows = summary
    ? summary.conciledCount + summary.duplicateCount + summary.rejectedCount ||
      summary.readCount + summary.skipCount
    : '—';

  const jobStatusClass =
    summary?.status === 'COMPLETED'
      ? 'badge--credit'
      : summary?.status === 'FAILED'
        ? 'badge--debit'
        : 'badge--neutral';

  return `
    <section class="module-section" id="batch-section" aria-labelledby="batch-heading">
      <div class="section-header">
        <div>
          <span class="section-eyebrow">Capa Batch · Spring Batch</span>
          <h2 id="batch-heading" class="section-title">Conciliación Batch (LRBA / Spring Batch)</h2>
        </div>
        <div class="section-endpoint mono">POST /api/v1/batch/reconciliation/run</div>
      </div>

      <article class="card batch-controls">
        <div class="batch-controls__inner">
          <div class="batch-controls__input">
            <label class="field-label" for="batchResourceInput">
              Recurso CSV de entrada <span class="label-optional">(vacío = CSV de muestra por defecto)</span>
            </label>
            <input
              id="batchResourceInput"
              type="text"
              class="input input--mono"
              value="${escapeHtml(state.batchInputResource)}"
              placeholder="${escapeHtml(DEFAULT_BATCH_RESOURCE)}"
              autocomplete="off"
              spellcheck="false"
            />
          </div>

          <div class="batch-controls__actions">
            <button type="button" id="runBatchBtn" class="btn btn--primary" ${state.runningBatch ? 'disabled' : ''}>
              ${
                state.runningBatch
                  ? '<span class="spinner" aria-hidden="true"></span> Ejecutando Job...'
                  : `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="5 3 19 12 5 21 5 3"></polygon>
                    </svg>
                    Ejecutar Job de Conciliación`
              }
            </button>
          </div>
        </div>

        ${
          state.batchError
            ? `
          <div class="alert alert--error" style="margin-top: 1rem;" role="alert">
            <div class="alert__header">
              <strong>Error al ejecutar el Job de conciliación</strong>
              <span class="alert__code">${escapeHtml(state.batchError.code)} · HTTP ${escapeHtml(
                state.batchError.status || 'ERR'
              )}</span>
            </div>
            <p class="alert__message">${escapeHtml(state.batchError.message)}</p>
            ${
              state.batchError.traceId
                ? `<div class="alert__trace">Trace ID: <code>${escapeHtml(state.batchError.traceId)}</code></div>`
                : ''
            }
          </div>`
            : ''
        }

        ${
          summary
            ? `
          <div class="batch-run-banner">
            <div class="batch-run-banner__left">
              <span class="badge ${jobStatusClass}">${escapeHtml(summary.status)}</span>
              <span class="mono">Job #${escapeHtml(summary.jobExecutionId)} · ${escapeHtml(summary.jobName)}</span>
              <span class="batch-run-banner__sep">·</span>
              <span class="mono">${escapeHtml(summary.inputResource)}</span>
            </div>
            <div class="batch-run-banner__right tabular-nums">
              Chunks (commits): <strong>${escapeHtml(summary.commitCount)}</strong> ·
              Finalizado: ${escapeHtml(formatDateTime(summary.finishedAt || summary.startedAt))}
            </div>
          </div>`
            : ''
        }
      </article>

      <!-- 3 Tarjetas de métricas del lote -->
      <div class="kpi-grid batch-kpi-grid">
        <article class="kpi-card kpi-card--accent-ok">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Procesados OK</span>
            <span class="badge badge--credit">CONCILED</span>
          </div>
          <div class="kpi-card__value tabular-nums">${escapeHtml(processedOk)}</div>
          <div class="kpi-card__meta">
            ${
              summary
                ? `Escritos: ${escapeHtml(summary.writeCount)} · Duplicados omitidos: ${escapeHtml(
                    summary.duplicateCount
                  )}`
                : 'Ejecuta el Job para ver registros conciliados'
            }
          </div>
        </article>

        <article class="kpi-card kpi-card--accent-warn">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Omitidos / Error (Skip)</span>
            <span class="badge badge--debit">SKIP POLICY</span>
          </div>
          <div class="kpi-card__value tabular-nums">${escapeHtml(skippedOrError)}</div>
          <div class="kpi-card__meta">
            ${
              summary
                ? `Rechazos totales (corruptos + negocio APX): <strong>${escapeHtml(
                    summary.rejectedCount
                  )}</strong>`
                : 'Registros corruptos saltados por SkipPolicy'
            }
          </div>
        </article>

        <article class="kpi-card">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Total</span>
            <span class="badge badge--neutral">LOTE CSV</span>
          </div>
          <div class="kpi-card__value tabular-nums">${escapeHtml(totalRows)}</div>
          <div class="kpi-card__meta">
            ${
              summary
                ? `Leídos: ${escapeHtml(summary.readCount)} · Incidencias en CSV: ${escapeHtml(
                    parsedCsv.rows.length
                  )}`
                : 'Total de líneas evaluadas en el fichero CSV'
            }
          </div>
        </article>
      </div>

      <!-- Tabla / Consola de incidencias error_report.csv y Auditoría -->
      <article class="card card--table">
        <div class="card__header card__header--wrap">
          <div class="subtabs" role="tablist" aria-label="Vistas de resultado Batch">
            <button
              type="button"
              role="tab"
              class="subtab ${state.batchViewTab === 'incidents' ? 'is-active' : ''}"
              data-batch-tab="incidents"
            >
              Incidencias (<code>error_report.csv</code>)
              ${summary ? `<span class="subtab__count">${parsedCsv.rows.length}</span>` : ''}
            </button>
            <button
              type="button"
              role="tab"
              class="subtab ${state.batchViewTab === 'console' ? 'is-active' : ''}"
              data-batch-tab="console"
            >
              Consola CSV
            </button>
            <button
              type="button"
              role="tab"
              class="subtab ${state.batchViewTab === 'audit' ? 'is-active' : ''}"
              data-batch-tab="audit"
            >
              Auditoría completa
              ${state.batchRecords.length ? `<span class="subtab__count">${state.batchRecords.length}</span>` : ''}
            </button>
          </div>

          <div class="table-toolbar">
            ${
              state.batchErrorReportCsv
                ? `
              <button type="button" id="downloadErrorReportBtn" class="btn btn--secondary btn--sm">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                Descargar error_report.csv
              </button>`
                : ''
            }
          </div>
        </div>

        <div class="card__body card__body--flush">
          ${
            !summary && !state.runningBatch
              ? `
            <div class="table-state table-state--muted">
              <p class="empty-title">Aún no se ha ejecutado ningún lote en esta sesión</p>
              <p class="empty-subtitle">
                Pulsa <strong>"Ejecutar Job de Conciliación"</strong> para lanzar <code>reconciliationJob</code> sobre
                <code>${escapeHtml(DEFAULT_BATCH_RESOURCE)}</code>, generar <code>error_report.csv</code> y actualizar saldos automáticamente.
              </p>
            </div>`
              : state.runningBatch
                ? `
            <div class="table-state table-state--muted">
              <span class="spinner spinner--dark" aria-hidden="true"></span>
              <span>Ejecutando chunks de Spring Batch y generando <code>error_report.csv</code>...</span>
            </div>`
                : state.batchViewTab === 'incidents'
                  ? renderIncidentsTable(parsedCsv)
                  : state.batchViewTab === 'console'
                    ? renderRawConsole(state.batchErrorReportCsv, summary)
                    : renderAuditTable(state.batchRecords)
          }
        </div>
      </article>
    </section>
  `;
}
