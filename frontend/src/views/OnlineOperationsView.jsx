import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FlaskConical,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { AccountBalanceCard } from '../components/AccountBalanceCard.jsx';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import { MovementDetailModal } from '../components/MovementDetailModal.jsx';
import {
  DEFAULT_ACCOUNT_NUMBER,
  MOVEMENT_STATUS_LABELS,
  MOVEMENT_TYPE_LABELS,
  ORIGIN_CHANNELS,
} from '../utils/constants.js';
import { mapFieldErrors } from '../utils/errorCatalog.js';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getTodayIsoDate,
} from '../utils/formatters.js';

const PAGE_SIZE_OPTIONS = [5, 10, 25];
const FIELD_FOCUS_ORDER = [
  'accountNumber',
  'amount',
  'currency',
  'concept',
  'operationDate',
  'valueDate',
  'channel',
  'reference',
];

function getVisiblePageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set([1, totalPages, currentPage]);
  if (currentPage > 1) pages.add(currentPage - 1);
  if (currentPage < totalPages) pages.add(currentPage + 1);
  return Array.from(pages).sort((a, b) => a - b);
}

function getIsoDateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function OnlineOperationsView({
  accountNumber,
  selectedAccount,
  loadingAccount,
  movements,
  movementsTotal,
  loadingMovements,
  movementsError,
  movementFilters,
  onChangeMovementFilters,
  onRefreshMovements,
  onSelectAccount,
  onCreateMovement,
  submittingTx,
  txFeedback,
  onClearFeedback,
}) {
  const today = getTodayIsoDate();

  const [form, setForm] = useState({
    accountNumber,
    movementType: 'CREDIT',
    amount: '',
    currency: selectedAccount?.currency || 'EUR',
    operationDate: today,
    valueDate: today,
    concept: '',
    channel: 'WEB',
    reference: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const fieldRefs = useRef({});

  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState('date_desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [selectedMovementId, setSelectedMovementId] = useState(null);

  // Sincroniza cuenta y divisa cuando el usuario cambia la cuenta activa en cabecera
  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      accountNumber,
      currency: selectedAccount?.currency || prev.currency || 'EUR',
    }));
    setFieldErrors({});
  }, [accountNumber, selectedAccount?.currency]);

  // Mapea los errores por campo devueltos por @RestControllerAdvice y enfoca el primer input erróneo
  useEffect(() => {
    if (txFeedback?.type === 'error' && txFeedback.error) {
      const mapped = mapFieldErrors(txFeedback.error);
      setFieldErrors(mapped);

      const firstInvalidField = FIELD_FOCUS_ORDER.find((field) => Boolean(mapped[field]));
      if (firstInvalidField && fieldRefs.current[firstInvalidField]) {
        fieldRefs.current[firstInvalidField].focus();
      }
    } else if (txFeedback?.type === 'success' || txFeedback === null) {
      setFieldErrors({});
    }
  }, [txFeedback]);

  // Reset de paginación al cambiar cuenta, filtros, fechas, búsqueda u orden
  useEffect(() => {
    setPage(1);
  }, [
    accountNumber,
    movementFilters.movementType,
    movementFilters.status,
    dateFrom,
    dateTo,
    searchQuery,
    sortOrder,
    pageSize,
  ]);

  const handleFieldChange = (field, value) => {
    // Limpia solo el error inline del campo que el usuario está corrigiendo
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }

    setForm((prev) => {
      if (field === 'operationDate' && prev.valueDate === prev.operationDate) {
        return { ...prev, operationDate: value, valueDate: value };
      }
      return { ...prev, [field]: value };
    });
  };

  const applyDemoPreset = (presetKey) => {
    if (txFeedback) onClearFeedback();
    setFieldErrors({});
    const accCurrency = selectedAccount?.currency || 'EUR';
    const currentBal = Number(selectedAccount?.balance ?? 1000);
    const todayDate = getTodayIsoDate();
    const stamp = String(Date.now()).slice(-4);

    if (presetKey === 'credit_ok') {
      setForm({
        accountNumber,
        movementType: 'CREDIT',
        amount: '250.00',
        currency: accCurrency,
        operationDate: todayDate,
        valueDate: todayDate,
        concept: 'Abono transferencia recibida demo',
        channel: 'WEB',
        reference: `DEMO-CR-${stamp}`,
      });
    } else if (presetKey === 'debit_ok') {
      setForm({
        accountNumber,
        movementType: 'DEBIT',
        amount: '45.50',
        currency: accCurrency,
        operationDate: todayDate,
        valueDate: todayDate,
        concept: 'Pago recibo suministro eléctrico',
        channel: 'MOBILE',
        reference: `DEMO-DB-${stamp}`,
      });
    } else if (presetKey === 'err_funds') {
      const excessive = (Math.max(currentBal, 100) + 500).toFixed(2);
      setForm({
        accountNumber,
        movementType: 'DEBIT',
        amount: excessive,
        currency: accCurrency,
        operationDate: todayDate,
        valueDate: todayDate,
        concept: 'Prueba cargo superior a saldo disponible',
        channel: 'WEB',
        reference: `TEST-422-FUNDS-${stamp}`,
      });
    } else if (presetKey === 'err_currency') {
      const wrongCurrency = accCurrency === 'EUR' ? 'USD' : 'EUR';
      setForm({
        accountNumber,
        movementType: 'CREDIT',
        amount: '100.00',
        currency: wrongCurrency,
        operationDate: todayDate,
        valueDate: todayDate,
        concept: 'Prueba divisa incompatible con cuenta',
        channel: 'WEB',
        reference: `TEST-422-FX-${stamp}`,
      });
    } else if (presetKey === 'err_validation') {
      setForm({
        accountNumber,
        movementType: 'DEBIT',
        amount: '0',
        currency: accCurrency,
        operationDate: todayDate,
        valueDate: todayDate,
        concept: '',
        channel: 'WEB',
        reference: '',
      });
    }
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
      valueDate: form.valueDate || form.operationDate || null,
      concept: String(form.concept || '').trim(),
      channel: form.channel || '',
      reference: String(form.reference || '').trim() || null,
    };

    const created = await onCreateMovement(payload);
    if (created) {
      setFieldErrors({});
      setForm((prev) => ({
        ...prev,
        amount: '',
        concept: '',
        reference: '',
      }));
    }
  };

  // Acción de recuperación rápida en función del ErrorCode de APX
  const getTxErrorRecovery = () => {
    const err = txFeedback?.type === 'error' ? txFeedback.error : null;
    if (!err) return {};

    if (err.code === 'APX_CURRENCY_MISMATCH' && selectedAccount?.currency) {
      return {
        actionLabel: `Usar divisa ${selectedAccount.currency}`,
        onAction: () => {
          handleFieldChange('currency', selectedAccount.currency);
          onClearFeedback();
        },
      };
    }

    if (err.code === 'APX_ACCOUNT_INACTIVE' && onSelectAccount) {
      return {
        actionLabel: 'Ir a cuenta operativa activa',
        onAction: () => {
          onClearFeedback();
          onSelectAccount(DEFAULT_ACCOUNT_NUMBER);
        },
      };
    }

    if (err.code === 'APX_INSUFFICIENT_FUNDS' && selectedAccount) {
      return {
        actionLabel: `Ajustar al saldo (${formatCurrency(
          selectedAccount.balance,
          selectedAccount.currency
        )})`,
        onAction: () => {
          handleFieldChange('amount', Number(selectedAccount.balance || 0).toFixed(2));
          onClearFeedback();
          fieldRefs.current.amount?.focus();
        },
      };
    }

    return {};
  };

  const txRecovery = getTxErrorRecovery();

  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const activeFiltersCount = [
    searchQuery.trim(),
    movementFilters.movementType,
    movementFilters.status,
    dateFrom,
    dateTo,
  ].filter(Boolean).length;

  const handleClearAllFilters = () => {
    setSearchQuery('');
    setDateFrom('');
    setDateTo('');
    if (movementFilters.movementType || movementFilters.status) {
      onChangeMovementFilters({ movementType: '', status: '' });
    }
  };

  const applyDateQuickRange = (daysAgo) => {
    setDateFrom(getIsoDateDaysAgo(daysAgo));
    setDateTo(getTodayIsoDate());
  };

  // Filtrado por fechas, búsqueda y ordenación
  const processedMovements = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = movements.filter((mov) => {
      const opDate = String(mov.operationDate || mov.createdAt || '').slice(0, 10);
      if (dateFrom && opDate && opDate < dateFrom) return false;
      if (dateTo && opDate && opDate > dateTo) return false;

      if (!q) return true;
      return (
        String(mov.concept || '').toLowerCase().includes(q) ||
        String(mov.reference || '').toLowerCase().includes(q) ||
        String(mov.movementId || '').toLowerCase().includes(q) ||
        String(mov.channel || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortOrder === 'amount_desc') {
        return Number(b.amount || 0) - Number(a.amount || 0);
      }
      const timeA = new Date(a.createdAt || a.operationDate || 0).getTime();
      const timeB = new Date(b.createdAt || b.operationDate || 0).getTime();
      return sortOrder === 'date_asc' ? timeA - timeB : timeB - timeA;
    });

    return sorted;
  }, [movements, dateFrom, dateTo, searchQuery, sortOrder]);

  const handleExportMovementsCsv = () => {
    if (processedMovements.length === 0) return;
    const headers = [
      'movementId',
      'accountNumber',
      'operationDate',
      'valueDate',
      'movementType',
      'amount',
      'currency',
      'balanceAfter',
      'concept',
      'channel',
      'reference',
      'status',
      'createdAt',
    ];
    const lines = [
      headers.join(','),
      ...processedMovements.map((m) => headers.map((key) => escapeCsvCell(m[key])).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `extracto_${accountNumber}_${getTodayIsoDate()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const totalFiltered = processedMovements.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFiltered);
  const paginatedMovements = processedMovements.slice(startIndex, endIndex);
  const pageNumbers = getVisiblePageNumbers(safePage, totalPages);

  // Previsualización de saldo proyectado
  const numericAmount = Number(form.amount);
  const hasValidPreviewAmount =
    selectedAccount &&
    form.accountNumber.trim() === selectedAccount.accountNumber &&
    form.amount !== '' &&
    !Number.isNaN(numericAmount) &&
    numericAmount > 0;
  const currentBalanceNum = Number(selectedAccount?.balance ?? 0);
  const projectedBalance = hasValidPreviewAmount
    ? form.movementType === 'CREDIT'
      ? currentBalanceNum + numericAmount
      : currentBalanceNum - numericAmount
    : null;
  const wouldOverdraft = projectedBalance !== null && projectedBalance < 0;

  const isCredit = form.movementType === 'CREDIT';

  const renderFieldError = (fieldName) => {
    const err = fieldErrors[fieldName];
    if (!err) return null;
    return (
      <span id={`err-${fieldName}`} className="field-error" role="alert">
        <AlertCircle size={13} aria-hidden="true" />
        {err.message}
      </span>
    );
  };

  return (
    <section className="module-section" aria-label="Operaciones Online ASO y APX">
      {/* Tarjeta dedicada de Saldo y Ficha de Cuenta */}
      <AccountBalanceCard
        accountNumber={accountNumber}
        selectedAccount={selectedAccount}
        loadingAccount={loadingAccount}
        movements={movements}
      />

      <div className="online-grid">
        {/* Tarjeta Nueva Transacción */}
        <article className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Nueva Transacción</h2>
              <p className="card__subtitle">
                <code>POST /api/v1/movements</code> · Validación ASO + Reglas APX
              </p>
            </div>
          </div>

          <div className="card__body">
            {/* Escenarios rápidos de prueba para entrevista */}
            <div className="demo-presets">
              <span className="demo-presets__label">
                <FlaskConical size={13} aria-hidden="true" />
                Escenarios rápidos:
              </span>
              <div className="demo-presets__chips">
                <button
                  type="button"
                  className="preset-chip preset-chip--ok"
                  onClick={() => applyDemoPreset('credit_ok')}
                >
                  +250 Ingreso
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => applyDemoPreset('debit_ok')}
                >
                  −45,50 Cargo
                </button>
                <button
                  type="button"
                  className="preset-chip preset-chip--warn"
                  onClick={() => applyDemoPreset('err_funds')}
                >
                  422 Sin fondos
                </button>
                <button
                  type="button"
                  className="preset-chip preset-chip--warn"
                  onClick={() => applyDemoPreset('err_currency')}
                >
                  422 Divisa
                </button>
                <button
                  type="button"
                  className="preset-chip preset-chip--warn"
                  onClick={() => applyDemoPreset('err_validation')}
                >
                  400 Validación
                </button>
              </div>
            </div>

            {txFeedback?.type === 'success' && (
              <div className="alert alert--success" role="status">
                <div className="alert__header">
                  <span className="alert__title-wrap">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <strong>Transacción contabilizada</strong>
                  </span>
                  <div className="alert__right">
                    <span className="alert__code">HTTP 201 · {txFeedback.movement.status}</span>
                    <button
                      type="button"
                      className="alert__dismiss"
                      onClick={onClearFeedback}
                      aria-label="Cerrar aviso"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                <p className="alert__message">
                  Movimiento{' '}
                  <button
                    type="button"
                    className="btn-link mono"
                    onClick={() => setSelectedMovementId(txFeedback.movement.movementId)}
                  >
                    {txFeedback.movement.movementId}
                  </button>{' '}
                  por{' '}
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
              <ErrorAlert
                error={txFeedback.error}
                onDismiss={onClearFeedback}
                actionLabel={txRecovery.actionLabel}
                onAction={txRecovery.onAction}
              />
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
                {renderFieldError('movementType')}
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="txAccountNumber">
                  Cuenta (IBAN)
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.accountNumber = el;
                  }}
                  id="txAccountNumber"
                  type="text"
                  className={`input input--mono ${
                    fieldErrors.accountNumber ? 'input--invalid' : ''
                  }`}
                  value={form.accountNumber}
                  onChange={(e) => handleFieldChange('accountNumber', e.target.value)}
                  placeholder="ES9121000418450200051332"
                  autoComplete="off"
                  aria-invalid={Boolean(fieldErrors.accountNumber)}
                  aria-describedby={fieldErrors.accountNumber ? 'err-accountNumber' : undefined}
                />
                {renderFieldError('accountNumber')}
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="txAmount">
                    Importe
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current.amount = el;
                    }}
                    id="txAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className={`input input--mono ${fieldErrors.amount ? 'input--invalid' : ''}`}
                    value={form.amount}
                    onChange={(e) => handleFieldChange('amount', e.target.value)}
                    placeholder="150.00"
                    aria-invalid={Boolean(fieldErrors.amount)}
                    aria-describedby={fieldErrors.amount ? 'err-amount' : undefined}
                  />
                  {renderFieldError('amount')}
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="txCurrency">
                    Divisa (ISO 4217)
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current.currency = el;
                    }}
                    id="txCurrency"
                    type="text"
                    maxLength={3}
                    className={`input input--mono ${fieldErrors.currency ? 'input--invalid' : ''}`}
                    value={form.currency}
                    onChange={(e) => handleFieldChange('currency', e.target.value.toUpperCase())}
                    placeholder="EUR"
                    aria-invalid={Boolean(fieldErrors.currency)}
                    aria-describedby={fieldErrors.currency ? 'err-currency' : undefined}
                  />
                  {renderFieldError('currency')}
                </div>
              </div>

              {projectedBalance !== null && (
                <div
                  className={`balance-preview ${wouldOverdraft ? 'balance-preview--warn' : ''}`}
                >
                  <span className="balance-preview__label">Saldo estimado tras operación</span>
                  <div className="balance-preview__values tabular-nums">
                    <span>{formatCurrency(currentBalanceNum, selectedAccount.currency)}</span>
                    <ArrowRight size={13} aria-hidden="true" />
                    <strong className={wouldOverdraft ? 'text-negative' : 'text-positive'}>
                      {formatCurrency(projectedBalance, selectedAccount.currency)}
                    </strong>
                  </div>
                  {wouldOverdraft && (
                    <span className="balance-preview__hint">
                      Supera el saldo disponible (APX devolverá 422 APX_INSUFFICIENT_FUNDS)
                    </span>
                  )}
                </div>
              )}

              <div className="form-group">
                <label className="field-label" htmlFor="txConcept">
                  Concepto
                </label>
                <input
                  ref={(el) => {
                    fieldRefs.current.concept = el;
                  }}
                  id="txConcept"
                  type="text"
                  maxLength={140}
                  className={`input ${fieldErrors.concept ? 'input--invalid' : ''}`}
                  value={form.concept}
                  onChange={(e) => handleFieldChange('concept', e.target.value)}
                  placeholder="Ej. Pago recibo suministro eléctrico"
                  aria-invalid={Boolean(fieldErrors.concept)}
                  aria-describedby={fieldErrors.concept ? 'err-concept' : undefined}
                />
                {renderFieldError('concept')}
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="txOperationDate">
                    Fecha operación
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current.operationDate = el;
                    }}
                    id="txOperationDate"
                    type="date"
                    className={`input ${fieldErrors.operationDate ? 'input--invalid' : ''}`}
                    value={form.operationDate}
                    onChange={(e) => handleFieldChange('operationDate', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.operationDate)}
                    aria-describedby={fieldErrors.operationDate ? 'err-operationDate' : undefined}
                  />
                  {renderFieldError('operationDate')}
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="txValueDate">
                    Fecha valor <span className="label-optional">(opc.)</span>
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current.valueDate = el;
                    }}
                    id="txValueDate"
                    type="date"
                    className={`input ${fieldErrors.valueDate ? 'input--invalid' : ''}`}
                    value={form.valueDate}
                    onChange={(e) => handleFieldChange('valueDate', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.valueDate)}
                    aria-describedby={fieldErrors.valueDate ? 'err-valueDate' : undefined}
                  />
                  {renderFieldError('valueDate')}
                </div>
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="txChannel">
                    Canal de origen
                  </label>
                  <select
                    ref={(el) => {
                      fieldRefs.current.channel = el;
                    }}
                    id="txChannel"
                    className={`input ${fieldErrors.channel ? 'input--invalid' : ''}`}
                    value={form.channel}
                    onChange={(e) => handleFieldChange('channel', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.channel)}
                    aria-describedby={fieldErrors.channel ? 'err-channel' : undefined}
                  >
                    {ORIGIN_CHANNELS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                  {renderFieldError('channel')}
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="txReference">
                    Referencia <span className="label-optional">(opc.)</span>
                  </label>
                  <input
                    ref={(el) => {
                      fieldRefs.current.reference = el;
                    }}
                    id="txReference"
                    type="text"
                    maxLength={64}
                    className={`input input--mono ${
                      fieldErrors.reference ? 'input--invalid' : ''
                    }`}
                    value={form.reference}
                    onChange={(e) => handleFieldChange('reference', e.target.value)}
                    placeholder="REF-2026-0001"
                    aria-invalid={Boolean(fieldErrors.reference)}
                    aria-describedby={fieldErrors.reference ? 'err-reference' : undefined}
                  />
                  {renderFieldError('reference')}
                </div>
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

        {/* Tarjeta Historial Paginado de Movimientos */}
        <article className="card card--table">
          <div className="card__header card__header--wrap">
            <div>
              <h2 className="card__title">Historial de Movimientos</h2>
              <p className="card__subtitle">
                <code>GET /api/v1/movements</code> · {movementsTotal} en servidor
                {activeFiltersCount > 0 ? ` · ${totalFiltered} tras filtros` : ''} · pulsa una fila
                para ver detalle
              </p>
            </div>

            <div className="table-toolbar">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                onClick={handleExportMovementsCsv}
                disabled={processedMovements.length === 0}
                title="Descargar extracto CSV de los movimientos filtrados"
              >
                <Download size={14} />
                Exportar CSV
              </button>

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

          {/* Barra completa de filtros, rango de fechas y buscador */}
          <div className="movements-filter-bar" aria-label="Filtros y buscador de movimientos">
            <div className="movements-filter-bar__row">
              <div className="search-box search-box--grow">
                <Search size={14} className="search-box__icon" aria-hidden="true" />
                <input
                  type="text"
                  className="input input--sm search-box__input search-box__input--full"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por concepto, referencia, canal o ID..."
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

              <select
                className="input input--sm"
                aria-label="Ordenar movimientos"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
              >
                <option value="date_desc">Más recientes</option>
                <option value="date_asc">Más antiguos</option>
                <option value="amount_desc">Mayor importe</option>
              </select>
            </div>

            <div className="movements-filter-bar__row movements-filter-bar__dates">
              <div className="date-range-group">
                <span className="date-range-label">
                  <Calendar size={13} aria-hidden="true" />
                  Fechas:
                </span>
                <label className="date-input-inline">
                  <span>Desde</span>
                  <input
                    type="date"
                    className={`input input--sm ${invalidDateRange ? 'input--invalid' : ''}`}
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="Fecha desde"
                  />
                </label>
                <label className="date-input-inline">
                  <span>Hasta</span>
                  <input
                    type="date"
                    className={`input input--sm ${invalidDateRange ? 'input--invalid' : ''}`}
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="Fecha hasta"
                  />
                </label>
              </div>

              <div className="date-presets-group">
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => applyDateQuickRange(0)}
                >
                  Hoy
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => applyDateQuickRange(7)}
                >
                  Últimos 7 días
                </button>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={() => applyDateQuickRange(30)}
                >
                  Últimos 30 días
                </button>

                {activeFiltersCount > 0 && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--xs"
                    onClick={handleClearAllFilters}
                  >
                    <RotateCcw size={12} />
                    Limpiar filtros ({activeFiltersCount})
                  </button>
                )}
              </div>
            </div>

            {invalidDateRange && (
              <span className="field-error" role="alert">
                <AlertCircle size={13} aria-hidden="true" />
                La fecha &ldquo;Desde&rdquo; no puede ser posterior a la fecha &ldquo;Hasta&rdquo;.
              </span>
            )}
          </div>

          <div className="card__body card__body--flush">
            {movementsError ? (
              <div className="table-state">
                <ErrorAlert
                  error={movementsError}
                  actionLabel="Reintentar consulta"
                  onAction={onRefreshMovements}
                />
              </div>
            ) : loadingMovements && movements.length === 0 ? (
              <div className="table-state table-state--muted">
                <span className="spinner spinner--dark" aria-hidden="true" />
                <span>Consultando movimientos en Capa ASO...</span>
              </div>
            ) : paginatedMovements.length === 0 ? (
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
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Concepto</th>
                        <th>Tipo</th>
                        <th className="col-right">Importe</th>
                        <th>Estado</th>
                        <th className="col-right">Detalle</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedMovements.map((mov) => {
                        const credit = mov.movementType === 'CREDIT';
                        return (
                          <tr
                            key={mov.movementId}
                            className="row-clickable"
                            onClick={() => setSelectedMovementId(mov.movementId)}
                          >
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
                              <span
                                className={`badge ${credit ? 'badge--credit' : 'badge--debit'}`}
                              >
                                {MOVEMENT_TYPE_LABELS[mov.movementType] || mov.movementType}
                              </span>
                            </td>
                            <td className="col-right tabular-nums">
                              <div
                                className={`cell-amount ${
                                  credit ? 'text-positive' : 'text-negative'
                                }`}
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
                            <td className="col-right">
                              <button
                                type="button"
                                className="btn-icon"
                                title="Ver detalle del movimiento (GET /api/v1/movements/{id})"
                                aria-label={`Ver detalle del movimiento ${mov.movementId}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedMovementId(mov.movementId);
                                }}
                              >
                                <Eye size={15} />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Barra de Paginación */}
                <div className="pagination-bar" aria-label="Paginación de movimientos">
                  <div className="pagination-bar__info tabular-nums">
                    Mostrando <strong>{startIndex + 1}</strong>–<strong>{endIndex}</strong> de{' '}
                    <strong>{totalFiltered}</strong> movimientos
                  </div>

                  <div className="pagination-bar__controls">
                    <label className="pagination-size">
                      <span>Filas:</span>
                      <select
                        className="input input--sm"
                        value={pageSize}
                        onChange={(e) => setPageSize(Number(e.target.value))}
                        aria-label="Filas por página"
                      >
                        {PAGE_SIZE_OPTIONS.map((size) => (
                          <option key={size} value={size}>
                            {size}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="pagination-buttons">
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Página anterior"
                      >
                        <ChevronLeft size={14} />
                        Anterior
                      </button>

                      {pageNumbers.map((num, index) => {
                        const prevNum = pageNumbers[index - 1];
                        const showEllipsis = prevNum && num - prevNum > 1;
                        return (
                          <span key={num} className="pagination-page-group">
                            {showEllipsis && <span className="pagination-ellipsis">…</span>}
                            <button
                              type="button"
                              className={`page-btn tabular-nums ${
                                num === safePage ? 'is-active' : ''
                              }`}
                              onClick={() => setPage(num)}
                              aria-current={num === safePage ? 'page' : undefined}
                            >
                              {num}
                            </button>
                          </span>
                        );
                      })}

                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Página siguiente"
                      >
                        Siguiente
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </article>
      </div>

      {/* Modal de detalle consumiendo GET /api/v1/movements/{movementId} */}
      <MovementDetailModal
        movementId={selectedMovementId}
        onClose={() => setSelectedMovementId(null)}
      />
    </section>
  );
}
