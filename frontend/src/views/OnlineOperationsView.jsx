import { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Search } from 'lucide-react';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import {
  MOVEMENT_STATUS_LABELS,
  MOVEMENT_TYPE_LABELS,
  ORIGIN_CHANNELS,
} from '../utils/constants.js';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getTodayIsoDate,
} from '../utils/formatters.js';

export function OnlineOperationsView({
  accountNumber,
  selectedAccount,
  movements,
  movementsTotal,
  loadingMovements,
  movementsError,
  movementFilters,
  onChangeMovementFilters,
  onRefreshMovements,
  onCreateMovement,
  submittingTx,
  txFeedback,
  onClearFeedback,
}) {
  const [form, setForm] = useState({
    accountNumber,
    movementType: 'CREDIT',
    amount: '',
    currency: selectedAccount?.currency || 'EUR',
    operationDate: getTodayIsoDate(),
    concept: '',
    channel: 'WEB',
    reference: '',
  });
  const [searchQuery, setSearchQuery] = useState('');

  // Sincroniza cuenta y divisa cuando el usuario cambia la cuenta activa en cabecera
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      accountNumber,
      currency: selectedAccount?.currency || prev.currency || 'EUR',
    }));
  }, [accountNumber, selectedAccount?.currency]);

  const handleFieldChange = (field, value) => {
    if (txFeedback) onClearFeedback();
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingTx) return;

    const rawAmount = String(form.amount ?? '').trim();
    const parsedAmount = rawAmount === '' ? null : Number(rawAmount);

    const payload = {
      accountNumber: String(form.accountNumber || '').trim(),
      movementType: form.movementType || null,
      amount: Number.isNaN(parsedAmount) ? null : parsedAmount,
      currency: String(form.currency || '').trim().toUpperCase(),
      operationDate: form.operationDate || null,
      valueDate: form.operationDate || null,
      concept: String(form.concept || '').trim(),
      channel: form.channel || '',
      reference: String(form.reference || '').trim() || null,
    };

    const created = await onCreateMovement(payload);
    if (created) {
      setForm((prev) => ({
        ...prev,
        amount: '',
        concept: '',
        reference: '',
      }));
    }
  };

  const filteredMovements = movements.filter((mov) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      String(mov.concept || '').toLowerCase().includes(q) ||
      String(mov.reference || '').toLowerCase().includes(q) ||
      String(mov.movementId || '').toLowerCase().includes(q) ||
      String(mov.channel || '').toLowerCase().includes(q)
    );
  });

  const isCredit = form.movementType === 'CREDIT';

  return (
    <section className="module-section" aria-label="Operaciones Online ASO y APX">
      <div className="online-grid">
        {/* Tarjeta Nueva Transacción */}
        <article className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Nueva Transacción</h2>
              <p className="card__subtitle">
                <code>POST /api/v1/movements</code> · Validación ASO + Contabilización APX
              </p>
            </div>
          </div>

          <div className="card__body">
            {txFeedback?.type === 'success' && (
              <div className="alert alert--success" role="status">
                <div className="alert__header">
                  <span className="alert__title-wrap">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <strong>Transacción contabilizada</strong>
                  </span>
                  <span className="alert__code">HTTP 201 · {txFeedback.movement.status}</span>
                </div>
                <p className="alert__message">
                  Movimiento <code className="mono">{txFeedback.movement.movementId}</code> por{' '}
                  <strong>
                    {formatCurrency(txFeedback.movement.amount, txFeedback.movement.currency)}
                  </strong>
                  . Saldo resultante:{' '}
                  <strong>
                    {formatCurrency(
                      txFeedback.movement.balanceAfter,
                      txFeedback.movement.currency
                    )}
                  </strong>
                  .
                </p>
              </div>
            )}

            {txFeedback?.type === 'error' && (
              <ErrorAlert title="Operación rechazada por el Core" error={txFeedback.error} />
            )}

            <form className="tx-form" onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <span className="field-label">Tipo de operación</span>
                <div className="segmented" role="radiogroup" aria-label="Tipo de movimiento">
                  <label className={`segmented__option ${isCredit ? 'is-selected-credit' : ''}`}>
                    <input
                      type="radio"
                      name="movementType"
                      value="CREDIT"
                      checked={isCredit}
                      onChange={() => handleFieldChange('movementType', 'CREDIT')}
                    />
                    <span>+ Ingreso (CREDIT)</span>
                  </label>
                  <label className={`segmented__option ${!isCredit ? 'is-selected-debit' : ''}`}>
                    <input
                      type="radio"
                      name="movementType"
                      value="DEBIT"
                      checked={!isCredit}
                      onChange={() => handleFieldChange('movementType', 'DEBIT')}
                    />
                    <span>− Cargo (DEBIT)</span>
                  </label>
                </div>
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="txAccountNumber">
                  Cuenta (IBAN)
                </label>
                <input
                  id="txAccountNumber"
                  type="text"
                  className="input input--mono"
                  value={form.accountNumber}
                  onChange={(e) => handleFieldChange('accountNumber', e.target.value)}
                  placeholder="ES9121000418450200051332"
                  autoComplete="off"
                />
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="txAmount">
                    Importe
                  </label>
                  <input
                    id="txAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="input input--mono"
                    value={form.amount}
                    onChange={(e) => handleFieldChange('amount', e.target.value)}
                    placeholder="150.00"
                  />
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="txCurrency">
                    Divisa (ISO 4217)
                  </label>
                  <input
                    id="txCurrency"
                    type="text"
                    maxLength={3}
                    className="input input--mono"
                    value={form.currency}
                    onChange={(e) => handleFieldChange('currency', e.target.value.toUpperCase())}
                    placeholder="EUR"
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="txConcept">
                  Concepto
                </label>
                <input
                  id="txConcept"
                  type="text"
                  maxLength={140}
                  className="input"
                  value={form.concept}
                  onChange={(e) => handleFieldChange('concept', e.target.value)}
                  placeholder="Ej. Pago recibo suministro eléctrico"
                />
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="txOperationDate">
                    Fecha de operación
                  </label>
                  <input
                    id="txOperationDate"
                    type="date"
                    className="input"
                    value={form.operationDate}
                    onChange={(e) => handleFieldChange('operationDate', e.target.value)}
                  />
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="txChannel">
                    Canal de origen
                  </label>
                  <select
                    id="txChannel"
                    className="input"
                    value={form.channel}
                    onChange={(e) => handleFieldChange('channel', e.target.value)}
                  >
                    {ORIGIN_CHANNELS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="txReference">
                  Referencia externa <span className="label-optional">(opcional)</span>
                </label>
                <input
                  id="txReference"
                  type="text"
                  maxLength={64}
                  className="input input--mono"
                  value={form.reference}
                  onChange={(e) => handleFieldChange('reference', e.target.value)}
                  placeholder="REF-20261218-0001"
                />
              </div>

              <div className="form-actions">
                <button type="submit" className="btn btn--primary btn--full" disabled={submittingTx}>
                  {submittingTx ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Procesando en APX...
                    </>
                  ) : (
                    'Registrar Transacción'
                  )}
                </button>
              </div>
            </form>
          </div>
        </article>

        {/* Tarjeta Historial de Movimientos */}
        <article className="card card--table">
          <div className="card__header card__header--wrap">
            <div>
              <h2 className="card__title">Historial de Movimientos</h2>
              <p className="card__subtitle">
                <code>GET /api/v1/movements</code> · Cuenta{' '}
                <span className="mono">{accountNumber}</span> ({movementsTotal} registros)
              </p>
            </div>

            <div className="table-toolbar">
              <div className="search-box">
                <Search size={14} className="search-box__icon" aria-hidden="true" />
                <input
                  type="text"
                  className="input input--sm search-box__input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar concepto o ref..."
                  aria-label="Buscar en movimientos"
                />
              </div>

              <select
                className="input input--sm"
                aria-label="Filtrar por tipo"
                value={movementFilters.movementType}
                onChange={(e) =>
                  onChangeMovementFilters({ ...movementFilters, movementType: e.target.value })
                }
              >
                <option value="">Todos los tipos</option>
                <option value="CREDIT">Ingresos (CREDIT)</option>
                <option value="DEBIT">Cargos (DEBIT)</option>
              </select>

              <select
                className="input input--sm"
                aria-label="Filtrar por estado"
                value={movementFilters.status}
                onChange={(e) =>
                  onChangeMovementFilters({ ...movementFilters, status: e.target.value })
                }
              >
                <option value="">Todos los estados</option>
                <option value="POSTED">Contabilizado</option>
                <option value="PENDING">Pendiente</option>
                <option value="REJECTED">Rechazado</option>
              </select>

              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={onRefreshMovements}
                disabled={loadingMovements}
              >
                <RefreshCw size={14} className={loadingMovements ? 'icon-spin' : ''} />
                Refrescar
              </button>
            </div>
          </div>

          <div className="card__body card__body--flush">
            {movementsError ? (
              <div className="table-state">
                <ErrorAlert title="No se pudo cargar el historial" error={movementsError} />
              </div>
            ) : loadingMovements && movements.length === 0 ? (
              <div className="table-state table-state--muted">
                <span className="spinner spinner--dark" aria-hidden="true" />
                <span>Consultando movimientos en Capa ASO...</span>
              </div>
            ) : filteredMovements.length === 0 ? (
              <div className="table-state table-state--muted">
                <p className="empty-title">
                  {movements.length === 0
                    ? 'Sin movimientos registrados en esta cuenta'
                    : 'Ningún movimiento coincide con el filtro de búsqueda'}
                </p>
                <p className="empty-subtitle">
                  {movements.length === 0
                    ? 'Registra una nueva transacción a la izquierda o lanza el Job de conciliación Batch.'
                    : 'Prueba a limpiar el buscador o los filtros de tipo y estado.'}
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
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
                    {filteredMovements.map((mov) => {
                      const credit = mov.movementType === 'CREDIT';
                      return (
                        <tr key={mov.movementId}>
                          <td className="col-date">
                            <div className="cell-primary tabular-nums">
                              {formatDate(mov.operationDate)}
                            </div>
                            <div className="cell-secondary tabular-nums">
                              {formatDateTime(mov.createdAt)}
                            </div>
                          </td>
                          <td>
                            <div className="cell-primary">{mov.concept}</div>
                            <div className="cell-secondary mono">
                              {mov.channel}
                              {mov.reference ? ` · ${mov.reference}` : ''}
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${credit ? 'badge--credit' : 'badge--debit'}`}>
                              {MOVEMENT_TYPE_LABELS[mov.movementType] || mov.movementType}
                            </span>
                          </td>
                          <td className="col-right tabular-nums">
                            <div
                              className={`cell-amount ${credit ? 'text-positive' : 'text-negative'}`}
                            >
                              {credit ? '+' : '−'}
                              {formatCurrency(mov.amount, mov.currency)}
                            </div>
                            <div className="cell-secondary">
                              Saldo: {formatCurrency(mov.balanceAfter, mov.currency)}
                            </div>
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
      </div>
    </section>
  );
}
