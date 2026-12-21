import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  FlaskConical,
  ReceiptText,
  Send,
} from 'lucide-react';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import { TransferReceiptModal } from '../components/TransferReceiptModal.jsx';
import {
  ACCOUNT_STATUS_LABELS,
  FALLBACK_SEED_ACCOUNTS,
  ORIGIN_CHANNELS,
} from '../utils/constants.js';
import {
  formatCurrency,
  formatDateTime,
  formatIban,
  getTodayIsoDate,
} from '../utils/formatters.js';

export function TransfersView({
  accounts,
  activeAccountNumber,
  onExecuteTransfer,
  submittingTransfer,
  transferError,
  onClearTransferError,
  transferHistory,
}) {
  const displayAccounts = accounts.length > 0 ? accounts : FALLBACK_SEED_ACCOUNTS;

  const defaultSource =
    displayAccounts.find((a) => a.accountNumber === activeAccountNumber)?.accountNumber ||
    displayAccounts[0]?.accountNumber ||
    '';
  const defaultDest =
    displayAccounts.find(
      (a) =>
        a.accountNumber !== defaultSource &&
        a.status === 'ACTIVE' &&
        a.currency ===
          (displayAccounts.find((s) => s.accountNumber === defaultSource)?.currency || 'EUR')
    )?.accountNumber ||
    displayAccounts.find((a) => a.accountNumber !== defaultSource)?.accountNumber ||
    '';

  const [sourceAccountNumber, setSourceAccountNumber] = useState(defaultSource);
  const [destinationAccountNumber, setDestinationAccountNumber] = useState(defaultDest);
  const [amount, setAmount] = useState('');
  const [concept, setConcept] = useState('');
  const [operationDate, setOperationDate] = useState(getTodayIsoDate());
  const [channel, setChannel] = useState('WEB');
  const [reference, setReference] = useState('');
  const [localErrors, setLocalErrors] = useState({});
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Asegura selección válida cuando llegan las cuentas reales del backend
  useEffect(() => {
    if (!displayAccounts.length) return;
    if (!displayAccounts.some((a) => a.accountNumber === sourceAccountNumber)) {
      setSourceAccountNumber(displayAccounts[0].accountNumber);
    }
    if (!displayAccounts.some((a) => a.accountNumber === destinationAccountNumber)) {
      const alt = displayAccounts.find((a) => a.accountNumber !== sourceAccountNumber);
      if (alt) setDestinationAccountNumber(alt.accountNumber);
    }
  }, [displayAccounts, sourceAccountNumber, destinationAccountNumber]);

  const sourceAccount = useMemo(
    () => displayAccounts.find((a) => a.accountNumber === sourceAccountNumber) || null,
    [displayAccounts, sourceAccountNumber]
  );

  const destinationAccount = useMemo(
    () => displayAccounts.find((a) => a.accountNumber === destinationAccountNumber) || null,
    [displayAccounts, destinationAccountNumber]
  );

  const sameAccount =
    Boolean(sourceAccountNumber) && sourceAccountNumber === destinationAccountNumber;
  const currencyMismatch =
    Boolean(sourceAccount?.currency && destinationAccount?.currency) &&
    sourceAccount.currency !== destinationAccount.currency;
  const sourceInactive =
    sourceAccount?.status === 'BLOCKED' || sourceAccount?.status === 'CLOSED';
  const destInactive =
    destinationAccount?.status === 'BLOCKED' || destinationAccount?.status === 'CLOSED';

  const numericAmount = Number(amount);
  const validPositiveAmount = amount !== '' && !Number.isNaN(numericAmount) && numericAmount > 0;
  const sourceCurrency = sourceAccount?.currency || 'EUR';
  const destCurrency = destinationAccount?.currency || sourceCurrency;

  const sourceBalanceBefore = Number(sourceAccount?.balance ?? 0);
  const destBalanceBefore = Number(destinationAccount?.balance ?? 0);
  const projectedSourceBalance =
    sourceAccount && validPositiveAmount ? sourceBalanceBefore - numericAmount : null;
  const projectedDestBalance =
    destinationAccount && validPositiveAmount && !currencyMismatch
      ? destBalanceBefore + numericAmount
      : null;
  const wouldOverdraft = projectedSourceBalance !== null && projectedSourceBalance < 0;

  const handleSwapAccounts = () => {
    onClearTransferError?.();
    setLocalErrors({});
    setSourceAccountNumber(destinationAccountNumber);
    setDestinationAccountNumber(sourceAccountNumber);
  };

  const applyPreset = (preset) => {
    onClearTransferError?.();
    setLocalErrors({});
    const operative = displayAccounts[0]?.accountNumber || 'ES9121000418450200051332';
    const payroll = displayAccounts[1]?.accountNumber || 'ES7921000813610123456789';
    const blocked =
      displayAccounts.find((a) => a.status === 'BLOCKED')?.accountNumber ||
      'ES1021000418450200099999';

    if (preset === 'ok') {
      setSourceAccountNumber(operative);
      setDestinationAccountNumber(payroll);
      setAmount('150.00');
      setConcept('Traspaso mensual ahorro nómina');
      setChannel('WEB');
      setReference('');
    } else if (preset === 'overdraft') {
      const bal = Number(
        displayAccounts.find((a) => a.accountNumber === payroll)?.balance ?? 50
      );
      setSourceAccountNumber(payroll);
      setDestinationAccountNumber(operative);
      setAmount((bal + 500).toFixed(2));
      setConcept('Prueba traspaso superior a saldo disponible');
      setChannel('MOBILE');
      setReference('');
    } else if (preset === 'saga_blocked') {
      setSourceAccountNumber(operative);
      setDestinationAccountNumber(blocked);
      setAmount('75.00');
      setConcept('Prueba compensación Saga hacia cuenta bloqueada');
      setChannel('WEB');
      setReference('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingTransfer) return;

    const errors = {};
    if (!sourceAccountNumber) {
      errors.sourceAccountNumber = 'Selecciona una cuenta de origen';
    }
    if (!destinationAccountNumber) {
      errors.destinationAccountNumber = 'Selecciona una cuenta de destino';
    }
    if (sameAccount) {
      errors.destinationAccountNumber = 'La cuenta de destino debe ser diferente a la de origen';
    }
    if (!validPositiveAmount) {
      errors.amount = 'Introduce un importe válido mayor o igual a 0.01';
    }
    if (!concept.trim()) {
      errors.concept = 'El concepto de la transferencia es obligatorio';
    }

    if (Object.keys(errors).length > 0) {
      setLocalErrors(errors);
      return;
    }

    setLocalErrors({});
    const receipt = await onExecuteTransfer({
      sourceAccountNumber,
      destinationAccountNumber,
      amount: Number(numericAmount.toFixed(2)),
      currency: sourceCurrency,
      concept: concept.trim(),
      operationDate: operationDate || getTodayIsoDate(),
      channel,
      reference: reference.trim() || undefined,
      sourceAccountSnapshot: {
        holderName: sourceAccount?.holderName,
        balanceBefore: sourceBalanceBefore,
      },
      destinationAccountSnapshot: {
        holderName: destinationAccount?.holderName,
        balanceBefore: destBalanceBefore,
      },
    });

    if (receipt) {
      setActiveReceipt(receipt);
      setAmount('');
      setConcept('');
      setReference('');
    }
  };

  return (
    <section className="module-section" aria-label="Transferencias entre cuentas">
      <div className="transfer-grid">
        {/* Columna izquierda: Formulario de Transferencia */}
        <article className="card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Nueva Transferencia entre Cuentas</h2>
              <p className="card__subtitle">
                Orquestación sobre <code>POST /api/v1/movements</code> (DEBIT origen + CREDIT
                destino con referencia <code>TRF-*</code>)
              </p>
            </div>
          </div>

          <div className="card__body">
            <div className="demo-presets">
              <span className="demo-presets__label">
                <FlaskConical size={13} aria-hidden="true" />
                Escenarios de demo:
              </span>
              <div className="demo-presets__chips">
                <button
                  type="button"
                  className="preset-chip preset-chip--ok"
                  onClick={() => applyPreset('ok')}
                >
                  150 € Operativa → Nómina
                </button>
                <button
                  type="button"
                  className="preset-chip preset-chip--warn"
                  onClick={() => applyPreset('overdraft')}
                >
                  422 Sin fondos
                </button>
                <button
                  type="button"
                  className="preset-chip preset-chip--warn"
                  onClick={() => applyPreset('saga_blocked')}
                >
                  Test Saga (destino bloqueado)
                </button>
              </div>
            </div>

            {transferError && (
              <ErrorAlert error={transferError} onDismiss={onClearTransferError} />
            )}

            <form className="tx-form" onSubmit={handleSubmit} noValidate>
              {/* Selector Cuenta Origen */}
              <div className="form-group">
                <label className="field-label" htmlFor="transferSource">
                  Cuenta origen (cargo DEBIT)
                </label>
                <select
                  id="transferSource"
                  className={`input ${localErrors.sourceAccountNumber ? 'input--invalid' : ''}`}
                  value={sourceAccountNumber}
                  onChange={(e) => {
                    onClearTransferError?.();
                    setLocalErrors((prev) => ({ ...prev, sourceAccountNumber: undefined }));
                    setSourceAccountNumber(e.target.value);
                  }}
                >
                  {displayAccounts.map((acc) => (
                    <option key={acc.accountNumber} value={acc.accountNumber}>
                      {acc.holderName} — {acc.accountNumber} ({acc.currency}) ·{' '}
                      {acc.balance !== null && acc.balance !== undefined
                        ? formatCurrency(acc.balance, acc.currency)
                        : '—'}
                      {acc.status !== 'ACTIVE' ? ` [${acc.status}]` : ''}
                    </option>
                  ))}
                </select>
                {localErrors.sourceAccountNumber && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {localErrors.sourceAccountNumber}
                  </span>
                )}
              </div>

              {/* Botón intercambiar origen/destino */}
              <div className="swap-row">
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={handleSwapAccounts}
                  title="Intercambiar cuenta origen y destino"
                >
                  <ArrowLeftRight size={13} />
                  Intercambiar cuentas
                </button>
              </div>

              {/* Selector Cuenta Destino */}
              <div className="form-group">
                <label className="field-label" htmlFor="transferDestination">
                  Cuenta destino (abono CREDIT)
                </label>
                <select
                  id="transferDestination"
                  className={`input ${
                    localErrors.destinationAccountNumber || sameAccount ? 'input--invalid' : ''
                  }`}
                  value={destinationAccountNumber}
                  onChange={(e) => {
                    onClearTransferError?.();
                    setLocalErrors((prev) => ({ ...prev, destinationAccountNumber: undefined }));
                    setDestinationAccountNumber(e.target.value);
                  }}
                >
                  {displayAccounts.map((acc) => (
                    <option key={acc.accountNumber} value={acc.accountNumber}>
                      {acc.holderName} — {acc.accountNumber} ({acc.currency}) ·{' '}
                      {acc.balance !== null && acc.balance !== undefined
                        ? formatCurrency(acc.balance, acc.currency)
                        : '—'}
                      {acc.status !== 'ACTIVE' ? ` [${acc.status}]` : ''}
                    </option>
                  ))}
                </select>
                {(localErrors.destinationAccountNumber || sameAccount) && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {localErrors.destinationAccountNumber ||
                      'La cuenta destino no puede ser la misma que la cuenta origen'}
                  </span>
                )}
              </div>

              {/* Avisos proactivos de negocio APX */}
              {(currencyMismatch || sourceInactive || destInactive) && (
                <div className="transfer-warnings">
                  {currencyMismatch && (
                    <div className="transfer-warning">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        Divisas distintas (<strong>{sourceCurrency}</strong> →{' '}
                        <strong>{destCurrency}</strong>): APX rechazará el abono con{' '}
                        <code>422 APX_CURRENCY_MISMATCH</code> y revertirá el cargo (Saga).
                      </span>
                    </div>
                  )}
                  {sourceInactive && (
                    <div className="transfer-warning">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        La cuenta origen está en estado <strong>{sourceAccount.status}</strong>{' '}
                        (APX devolverá <code>422 APX_ACCOUNT_INACTIVE</code>).
                      </span>
                    </div>
                  )}
                  {destInactive && (
                    <div className="transfer-warning">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        La cuenta destino está en estado <strong>{destinationAccount.status}</strong>
                        : si continúas, se probará la compensación automática Saga al rechazarse el
                        abono.
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="transferAmount">
                    Importe ({sourceCurrency})
                  </label>
                  <input
                    id="transferAmount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    className={`input input--mono ${localErrors.amount ? 'input--invalid' : ''}`}
                    value={amount}
                    onChange={(e) => {
                      onClearTransferError?.();
                      setLocalErrors((prev) => ({ ...prev, amount: undefined }));
                      setAmount(e.target.value);
                    }}
                    placeholder="150.00"
                  />
                  {localErrors.amount && (
                    <span className="field-error" role="alert">
                      <AlertCircle size={13} aria-hidden="true" />
                      {localErrors.amount}
                    </span>
                  )}
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="transferDate">
                    Fecha de operación
                  </label>
                  <input
                    id="transferDate"
                    type="date"
                    className="input"
                    value={operationDate}
                    onChange={(e) => setOperationDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="transferConcept">
                  Concepto
                </label>
                <input
                  id="transferConcept"
                  type="text"
                  maxLength={100}
                  className={`input ${localErrors.concept ? 'input--invalid' : ''}`}
                  value={concept}
                  onChange={(e) => {
                    onClearTransferError?.();
                    setLocalErrors((prev) => ({ ...prev, concept: undefined }));
                    setConcept(e.target.value);
                  }}
                  placeholder="Ej. Traspaso mensual entre cuentas"
                />
                {localErrors.concept && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {localErrors.concept}
                  </span>
                )}
              </div>

              <div className="form-row form-row--2">
                <div className="form-group">
                  <label className="field-label" htmlFor="transferChannel">
                    Canal de origen
                  </label>
                  <select
                    id="transferChannel"
                    className="input"
                    value={channel}
                    onChange={(e) => setChannel(e.target.value)}
                  >
                    {ORIGIN_CHANNELS.map((ch) => (
                      <option key={ch.value} value={ch.value}>
                        {ch.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="field-label" htmlFor="transferRef">
                    Referencia <span className="label-optional">(auto TRF-*)</span>
                  </label>
                  <input
                    id="transferRef"
                    type="text"
                    maxLength={64}
                    className="input input--mono"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Generación automática"
                  />
                </div>
              </div>

              <div className="form-actions">
                <button
                  type="submit"
                  className="btn btn--primary btn--full"
                  disabled={submittingTransfer || sameAccount}
                >
                  {submittingTransfer ? (
                    <>
                      <span className="spinner" aria-hidden="true" />
                      Ejecutando transferencia...
                    </>
                  ) : (
                    <>
                      <Send size={15} />
                      Confirmar transferencia
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </article>

        {/* Columna derecha: Vista previa en tiempo real de ambos saldos */}
        <article className="card transfer-preview-card">
          <div className="card__header">
            <div>
              <h2 className="card__title">Resumen y Proyección de Saldos</h2>
              <p className="card__subtitle">Impacto estimado en ambas cuentas antes de confirmar</p>
            </div>
          </div>

          <div className="card__body transfer-preview-body">
            {/* Tarjeta Origen */}
            <div className={`preview-account ${wouldOverdraft ? 'preview-account--warn' : ''}`}>
              <div className="preview-account__top">
                <span className="preview-account__role">ORIGEN · CARGO (DEBIT)</span>
                {sourceAccount && (
                  <span
                    className={`badge badge--account-${String(
                      sourceAccount.status || 'active'
                    ).toLowerCase()}`}
                  >
                    {ACCOUNT_STATUS_LABELS[sourceAccount.status] || sourceAccount.status}
                  </span>
                )}
              </div>
              <div className="preview-account__holder">
                {sourceAccount?.holderName || 'Selecciona cuenta origen'}
              </div>
              <div className="preview-account__iban mono">
                {sourceAccount ? formatIban(sourceAccount.accountNumber) : '—'}
              </div>

              <div className="preview-account__balance tabular-nums">
                <div>
                  <span className="preview-account__caption">Saldo actual</span>
                  <strong>
                    {sourceAccount
                      ? formatCurrency(sourceAccount.balance, sourceAccount.currency)
                      : '—'}
                  </strong>
                </div>
                {projectedSourceBalance !== null && (
                  <>
                    <ArrowRight size={15} className="preview-account__arrow" aria-hidden="true" />
                    <div>
                      <span className="preview-account__caption">Saldo estimado</span>
                      <strong className={wouldOverdraft ? 'text-negative' : ''}>
                        {formatCurrency(projectedSourceBalance, sourceAccount.currency)}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="preview-flow-connector" aria-hidden="true">
              <span className="preview-flow-pill tabular-nums">
                <ArrowDown size={14} />
                {validPositiveAmount ? formatCurrency(numericAmount, sourceCurrency) : 'Importe'}
              </span>
            </div>

            {/* Tarjeta Destino */}
            <div className="preview-account preview-account--dest">
              <div className="preview-account__top">
                <span className="preview-account__role">DESTINO · ABONO (CREDIT)</span>
                {destinationAccount && (
                  <span
                    className={`badge badge--account-${String(
                      destinationAccount.status || 'active'
                    ).toLowerCase()}`}
                  >
                    {ACCOUNT_STATUS_LABELS[destinationAccount.status] || destinationAccount.status}
                  </span>
                )}
              </div>
              <div className="preview-account__holder">
                {destinationAccount?.holderName || 'Selecciona cuenta destino'}
              </div>
              <div className="preview-account__iban mono">
                {destinationAccount ? formatIban(destinationAccount.accountNumber) : '—'}
              </div>

              <div className="preview-account__balance tabular-nums">
                <div>
                  <span className="preview-account__caption">Saldo actual</span>
                  <strong>
                    {destinationAccount
                      ? formatCurrency(destinationAccount.balance, destinationAccount.currency)
                      : '—'}
                  </strong>
                </div>
                {projectedDestBalance !== null && (
                  <>
                    <ArrowRight size={15} className="preview-account__arrow" aria-hidden="true" />
                    <div>
                      <span className="preview-account__caption">Saldo estimado</span>
                      <strong className="text-positive">
                        {formatCurrency(projectedDestBalance, destinationAccount.currency)}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="preview-meta-list">
              <div className="preview-meta-row">
                <span>Comisión bancaria</span>
                <strong className="text-positive">0,00 {sourceCurrency} (Sin comisión)</strong>
              </div>
              <div className="preview-meta-row">
                <span>Ejecución</span>
                <strong>Inmediata (ASO / APX)</strong>
              </div>
              <div className="preview-meta-row">
                <span>Protección consistencia</span>
                <strong>Compensación automática Saga</strong>
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Historial de transferencias realizadas en esta sesión */}
      <article className="card card--table">
        <div className="card__header">
          <div>
            <h2 className="card__title">Transferencias de esta sesión</h2>
            <p className="card__subtitle">
              Pulsa en &ldquo;Ver justificante&rdquo; para volver a consultar o imprimir cualquier
              operación
            </p>
          </div>
          <span className="badge badge--neutral">{transferHistory.length} ejecutadas</span>
        </div>

        <div className="card__body card__body--flush">
          {transferHistory.length === 0 ? (
            <div className="table-state table-state--muted">
              <p className="empty-title">Aún no has realizado transferencias en esta sesión</p>
              <p className="empty-subtitle">
                Completa el formulario superior para traspasar fondos entre cuentas y generar el
                justificante oficial.
              </p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data-table data-table--compact">
                <thead>
                  <tr>
                    <th>Fecha / Ref</th>
                    <th>Origen → Destino</th>
                    <th>Concepto</th>
                    <th className="col-right">Importe</th>
                    <th className="col-right">Justificante</th>
                  </tr>
                </thead>
                <tbody>
                  {transferHistory.map((item) => (
                    <tr key={item.transferReference}>
                      <td>
                        <div className="cell-primary tabular-nums">
                          {formatDateTime(item.executedAt)}
                        </div>
                        <div className="cell-secondary mono">{item.transferReference}</div>
                      </td>
                      <td>
                        <div className="cell-primary">
                          {item.sourceAccount?.holderName || item.debitMovement.accountNumber}{' '}
                          <span className="text-muted">→</span>{' '}
                          {item.destinationAccount?.holderName || item.creditMovement.accountNumber}
                        </div>
                        <div className="cell-secondary mono">
                          {item.debitMovement.accountNumber.slice(-8)} →{' '}
                          {item.creditMovement.accountNumber.slice(-8)}
                        </div>
                      </td>
                      <td>{item.concept}</td>
                      <td className="col-right tabular-nums">
                        <strong className="cell-amount">
                          {formatCurrency(item.amount, item.currency)}
                        </strong>
                      </td>
                      <td className="col-right">
                        <button
                          type="button"
                          className="btn btn--secondary btn--xs"
                          onClick={() => setActiveReceipt(item)}
                        >
                          <ReceiptText size={13} />
                          Ver justificante
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </article>

      {/* Modal de Justificante oficial */}
      <TransferReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </section>
  );
}
