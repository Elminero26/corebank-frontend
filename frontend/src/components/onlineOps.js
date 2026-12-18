import {
  MOVEMENT_STATUS_LABELS,
  MOVEMENT_TYPE_LABELS,
  ORIGIN_CHANNELS,
} from '../utils/constants.js';
import {
  escapeHtml,
  formatCurrency,
  formatDate,
  formatDateTime,
} from '../utils/formatters.js';

function renderAlert(feedback) {
  if (!feedback) return '';

  if (feedback.type === 'success') {
    const m = feedback.movement;
    return `
      <div class="alert alert--success" role="status">
        <div class="alert__header">
          <strong>Transacción contabilizada correctamente</strong>
          <span class="alert__code">HTTP 201 · ${escapeHtml(m.status)}</span>
        </div>
        <p class="alert__message">
          Movimiento <code class="mono">${escapeHtml(m.movementId)}</code> registrado por
          <strong>${escapeHtml(formatCurrency(m.amount, m.currency))}</strong>.
          Saldo resultante: <strong>${escapeHtml(formatCurrency(m.balanceAfter, m.currency))}</strong>.
        </p>
      </div>
    `;
  }

  const err = feedback.error;
  return `
    <div class="alert alert--error" role="alert">
      <div class="alert__header">
        <strong>Error en la operación</strong>
        <span class="alert__code">${escapeHtml(err.code)} · HTTP ${escapeHtml(err.status || 'ERR')}</span>
      </div>
      <p class="alert__message">${escapeHtml(err.message)}</p>
      ${
        err.errors && err.errors.length > 0
          ? `
        <ul class="alert__list">
          ${err.errors
            .map(
              (item) => `
            <li>
              <code>${escapeHtml(item.field)}</code>: ${escapeHtml(item.message)}
              ${
                item.rejectedValue !== null && item.rejectedValue !== undefined && item.rejectedValue !== ''
                  ? `<span class="alert__rejected">(recibido: <code>${escapeHtml(item.rejectedValue)}</code>)</span>`
                  : ''
              }
            </li>`
            )
            .join('')}
        </ul>`
          : ''
      }
      ${
        err.traceId
          ? `<div class="alert__trace">Trace ID (<code>X-Correlation-Id</code>): <code>${escapeHtml(
              err.traceId
            )}</code></div>`
          : ''
      }
    </div>
  `;
}

export function renderOnlineOperations(state) {
  const form = state.txForm;
  const isCredit = form.movementType === 'CREDIT';

  return `
    <section class="module-section" id="online-section" aria-labelledby="online-heading">
      <div class="section-header">
        <div>
          <span class="section-eyebrow">Capa Online · REST API</span>
          <h2 id="online-heading" class="section-title">Operaciones Online (ASO / APX)</h2>
        </div>
        <div class="section-endpoint mono">POST / GET /api/v1/movements</div>
      </div>

      <div class="online-grid">
        <!-- Tarjeta Nueva Transacción -->
        <article class="card">
          <div class="card__header">
            <div>
              <h3 class="card__title">Nueva Transacción</h3>
              <p class="card__subtitle">Alta de movimiento validada en ASO y contabilizada en APX</p>
            </div>
          </div>

          <div class="card__body">
            ${renderAlert(state.txFeedback)}

            <form id="transactionForm" class="tx-form" novalidate>
              <div class="form-group">
                <span class="field-label">Tipo de operación</span>
                <div class="segmented" role="radiogroup" aria-label="Tipo de movimiento">
                  <label class="segmented__option ${isCredit ? 'is-selected-credit' : ''}">
                    <input type="radio" name="movementType" value="CREDIT" ${isCredit ? 'checked' : ''} />
                    <span>+ Ingreso (CREDIT)</span>
                  </label>
                  <label class="segmented__option ${!isCredit ? 'is-selected-debit' : ''}">
                    <input type="radio" name="movementType" value="DEBIT" ${!isCredit ? 'checked' : ''} />
                    <span>− Cargo (DEBIT)</span>
                  </label>
                </div>
              </div>

              <div class="form-group">
                <label class="field-label" for="txAccountNumber">Cuenta (IBAN)</label>
                <input
                  id="txAccountNumber"
                  name="accountNumber"
                  type="text"
                  class="input input--mono"
                  value="${escapeHtml(form.accountNumber)}"
                  placeholder="ES9121000418450200051332"
                  autocomplete="off"
                />
              </div>

              <div class="form-row form-row--2">
                <div class="form-group">
                  <label class="field-label" for="txAmount">Importe</label>
                  <input
                    id="txAmount"
                    name="amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    class="input input--mono"
                    value="${escapeHtml(form.amount)}"
                    placeholder="150.00"
                  />
                </div>

                <div class="form-group">
                  <label class="field-label" for="txCurrency">Divisa (ISO 4217)</label>
                  <input
                    id="txCurrency"
                    name="currency"
                    type="text"
                    maxlength="3"
                    class="input input--mono"
                    value="${escapeHtml(form.currency)}"
                    placeholder="EUR"
                  />
                </div>
              </div>

              <div class="form-group">
                <label class="field-label" for="txConcept">Concepto</label>
                <input
                  id="txConcept"
                  name="concept"
                  type="text"
                  maxlength="140"
                  class="input"
                  value="${escapeHtml(form.concept)}"
                  placeholder="Ej. Pago recibo suministro eléctrico"
                />
              </div>

              <div class="form-row form-row--2">
                <div class="form-group">
                  <label class="field-label" for="txOperationDate">Fecha de operación</label>
                  <input
                    id="txOperationDate"
                    name="operationDate"
                    type="date"
                    class="input"
                    value="${escapeHtml(form.operationDate)}"
                  />
                </div>

                <div class="form-group">
                  <label class="field-label" for="txChannel">Canal de origen</label>
                  <select id="txChannel" name="channel" class="input">
                    ${ORIGIN_CHANNELS.map(
                      (ch) =>
                        `<option value="${escapeHtml(ch.value)}" ${
                          form.channel === ch.value ? 'selected' : ''
                        }>${escapeHtml(ch.label)}</option>`
                    ).join('')}
                  </select>
                </div>
              </div>

              <div class="form-group">
                <label class="field-label" for="txReference">Referencia externa <span class="label-optional">(opcional)</span></label>
                <input
                  id="txReference"
                  name="reference"
                  type="text"
                  maxlength="64"
                  class="input input--mono"
                  value="${escapeHtml(form.reference)}"
                  placeholder="REF-20261218-0001"
                />
              </div>

              <div class="form-actions">
                <button type="submit" class="btn btn--primary btn--full" ${state.submittingTx ? 'disabled' : ''}>
                  ${
                    state.submittingTx
                      ? '<span class="spinner" aria-hidden="true"></span> Procesando en APX...'
                      : 'Registrar Transacción'
                  }
                </button>
              </div>
            </form>
          </div>
        </article>

        <!-- Tarjeta Historial de Movimientos -->
        <article class="card card--table">
          <div class="card__header card__header--wrap">
            <div>
              <h3 class="card__title">Historial de Movimientos</h3>
              <p class="card__subtitle">
                Cuenta <span class="mono">${escapeHtml(state.accountNumber)}</span> ·
                ${escapeHtml(state.movementsTotal)} registros
              </p>
            </div>

            <div class="table-toolbar">
              <select id="movementTypeFilter" class="input input--sm" aria-label="Filtrar por tipo">
                <option value="" ${state.movementFilters.movementType === '' ? 'selected' : ''}>Todos los tipos</option>
                <option value="CREDIT" ${state.movementFilters.movementType === 'CREDIT' ? 'selected' : ''}>Ingresos (CREDIT)</option>
                <option value="DEBIT" ${state.movementFilters.movementType === 'DEBIT' ? 'selected' : ''}>Cargos (DEBIT)</option>
              </select>

              <select id="movementStatusFilter" class="input input--sm" aria-label="Filtrar por estado">
                <option value="" ${state.movementFilters.status === '' ? 'selected' : ''}>Todos los estados</option>
                <option value="POSTED" ${state.movementFilters.status === 'POSTED' ? 'selected' : ''}>Contabilizado (POSTED)</option>
                <option value="PENDING" ${state.movementFilters.status === 'PENDING' ? 'selected' : ''}>Pendiente (PENDING)</option>
                <option value="REJECTED" ${state.movementFilters.status === 'REJECTED' ? 'selected' : ''}>Rechazado (REJECTED)</option>
              </select>

              <button type="button" id="refreshMovementsBtn" class="btn btn--secondary btn--sm" ${
                state.loadingMovements ? 'disabled' : ''
              }>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="${
                  state.loadingMovements ? 'icon-spin' : ''
                }">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
                Refrescar
              </button>
            </div>
          </div>

          <div class="card__body card__body--flush">
            ${
              state.movementsError
                ? `
              <div class="table-state">
                <div class="alert alert--error">
                  <div class="alert__header">
                    <strong>No se pudo cargar el historial</strong>
                    <span class="alert__code">${escapeHtml(state.movementsError.code)}</span>
                  </div>
                  <p class="alert__message">${escapeHtml(state.movementsError.message)}</p>
                </div>
              </div>`
                : state.loadingMovements && state.movements.length === 0
                  ? `
              <div class="table-state table-state--muted">
                <span class="spinner spinner--dark" aria-hidden="true"></span>
                <span>Consultando movimientos en Capa ASO...</span>
              </div>`
                  : state.movements.length === 0
                    ? `
              <div class="table-state table-state--muted">
                <p class="empty-title">Sin movimientos registrados</p>
                <p class="empty-subtitle">
                  Registra una transacción desde el formulario o ejecuta el Job de conciliación Batch para ver movimientos aquí.
                </p>
              </div>`
                    : `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Fecha</th>
                      <th>Concepto</th>
                      <th>Tipo</th>
                      <th class="col-right">Importe</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${state.movements
                      .map((mov) => {
                        const credit = mov.movementType === 'CREDIT';
                        const sign = credit ? '+' : '−';
                        const typeLabel = MOVEMENT_TYPE_LABELS[mov.movementType] || mov.movementType;
                        const statusLabel = MOVEMENT_STATUS_LABELS[mov.status] || mov.status;
                        return `
                          <tr>
                            <td class="col-date">
                              <div class="cell-primary tabular-nums">${escapeHtml(formatDate(mov.operationDate))}</div>
                              <div class="cell-secondary tabular-nums">${escapeHtml(formatDateTime(mov.createdAt))}</div>
                            </td>
                            <td>
                              <div class="cell-primary">${escapeHtml(mov.concept)}</div>
                              <div class="cell-secondary mono">
                                ${escapeHtml(mov.channel)}${mov.reference ? ` · ${escapeHtml(mov.reference)}` : ''}
                              </div>
                            </td>
                            <td>
                              <span class="badge ${credit ? 'badge--credit' : 'badge--debit'}">
                                ${escapeHtml(typeLabel)}
                              </span>
                            </td>
                            <td class="col-right tabular-nums">
                              <div class="cell-amount ${credit ? 'text-positive' : 'text-negative'}">
                                ${sign}${escapeHtml(formatCurrency(mov.amount, mov.currency))}
                              </div>
                              <div class="cell-secondary">
                                Saldo: ${escapeHtml(formatCurrency(mov.balanceAfter, mov.currency))}
                              </div>
                            </td>
                            <td>
                              <span class="badge badge--status-${escapeHtml(String(mov.status || '').toLowerCase())}">
                                ${escapeHtml(statusLabel)}
                              </span>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>`
            }
          </div>
        </article>
      </div>
    </section>
  `;
}
