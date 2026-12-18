import { ACCOUNT_STATUS_LABELS, FALLBACK_SEED_ACCOUNTS } from '../utils/constants.js';
import { escapeHtml, formatCurrency, formatDateTime, formatIban } from '../utils/formatters.js';

export function renderHeaderAndKpis(state) {
  const accounts = state.accounts.length > 0 ? state.accounts : FALLBACK_SEED_ACCOUNTS;
  const account = state.selectedAccount;
  const isCustomAccount = !accounts.some((a) => a.accountNumber === state.accountNumber);

  const balanceText = account
    ? formatCurrency(account.balance, account.currency)
    : state.accountError
      ? 'No disponible'
      : '—';

  const accountStatusKey = account?.status || null;
  const accountStatusLabel = accountStatusKey
    ? ACCOUNT_STATUS_LABELS[accountStatusKey] || accountStatusKey
    : null;

  const creditCount = state.movements.filter((m) => m.movementType === 'CREDIT').length;
  const debitCount = state.movements.filter((m) => m.movementType === 'DEBIT').length;

  const backendOnline = state.backendStatus === 'online';
  const backendChecking = state.backendStatus === 'checking';

  const statusBadgeClass = backendChecking
    ? 'status-pill status-pill--checking'
    : backendOnline
      ? 'status-pill status-pill--online'
      : 'status-pill status-pill--offline';

  const statusLabel = backendChecking
    ? 'Comprobando...'
    : backendOnline
      ? 'Online'
      : 'Offline';

  return `
    <header class="topbar">
      <div class="container topbar__inner">
        <div class="brand">
          <div class="brand__logo" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M3 21h18" />
              <path d="M3 10h18" />
              <path d="M5 6l7-3 7 3" />
              <path d="M4 10v11" />
              <path d="M20 10v11" />
              <path d="M8 14v3" />
              <path d="M12 14v3" />
              <path d="M16 14v3" />
            </svg>
          </div>
          <div>
            <div class="brand__title">CoreBank Simulator</div>
            <div class="brand__subtitle">Consola Técnica · ASO / APX &amp; LRBA Spring Batch</div>
          </div>
        </div>

        <nav class="view-tabs" aria-label="Secciones principales">
          <button type="button" class="view-tab ${state.activeTab === 'all' ? 'is-active' : ''}" data-tab="all">
            Vista General
          </button>
          <button type="button" class="view-tab ${state.activeTab === 'online' ? 'is-active' : ''}" data-tab="online">
            Online (ASO/APX)
          </button>
          <button type="button" class="view-tab ${state.activeTab === 'batch' ? 'is-active' : ''}" data-tab="batch">
            Batch (LRBA)
          </button>
        </nav>

        <div class="topbar__meta">
          <span class="env-chip" title="API destino configurada en Vite proxy">
            <span class="dot ${backendOnline ? 'dot--online' : backendChecking ? 'dot--checking' : 'dot--offline'}"></span>
            API :8080
          </span>
        </div>
      </div>
    </header>

    <section class="account-bar">
      <div class="container account-bar__inner">
        <div class="account-bar__selector">
          <label class="field-label" for="accountSelect">Cuenta activa (semilla / BBDD)</label>
          <select id="accountSelect" class="input select-account">
            ${accounts
              .map((acc) => {
                const selected = acc.accountNumber === state.accountNumber ? 'selected' : '';
                const statusTag = acc.status && acc.status !== 'ACTIVE' ? ` [${acc.status}]` : '';
                const balanceHint =
                  acc.balance !== null && acc.balance !== undefined
                    ? ` · ${formatCurrency(acc.balance, acc.currency)}`
                    : '';
                return `<option value="${escapeHtml(acc.accountNumber)}" ${selected}>${escapeHtml(
                  acc.holderName || 'Cuenta'
                )} — ${escapeHtml(acc.accountNumber)} (${escapeHtml(acc.currency)})${escapeHtml(
                  statusTag
                )}${escapeHtml(balanceHint)}</option>`;
              })
              .join('')}
            ${
              isCustomAccount
                ? `<option value="${escapeHtml(state.accountNumber)}" selected>Cuenta personalizada — ${escapeHtml(
                    state.accountNumber
                  )}</option>`
                : ''
            }
          </select>
        </div>

        <form id="customAccountForm" class="account-bar__lookup" novalidate>
          <div class="lookup-field">
            <label class="field-label" for="accountInput">ID / IBAN de cuenta</label>
            <div class="lookup-row">
              <input
                id="accountInput"
                name="accountNumber"
                type="text"
                class="input input--mono"
                value="${escapeHtml(state.accountNumber)}"
                placeholder="ES9121000418450200051332"
                autocomplete="off"
                spellcheck="false"
              />
              <button type="submit" class="btn btn--secondary" ${state.loadingAccount ? 'disabled' : ''}>
                ${state.loadingAccount ? 'Cargando...' : 'Consultar'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>

    <section class="container kpi-section" aria-label="Resumen de cuenta y estado del sistema">
      ${
        state.accountError
          ? `
        <div class="alert alert--error alert--compact" role="alert">
          <div class="alert__header">
            <strong>Error al consultar la cuenta</strong>
            <span class="alert__code">${escapeHtml(state.accountError.code)} · HTTP ${escapeHtml(
              state.accountError.status || 'ERR'
            )}</span>
          </div>
          <p class="alert__message">${escapeHtml(state.accountError.message)}</p>
          ${
            state.accountError.errors?.length
              ? `<ul class="alert__list">${state.accountError.errors
                  .map(
                    (err) =>
                      `<li><code>${escapeHtml(err.field)}</code>: ${escapeHtml(err.message)}</li>`
                  )
                  .join('')}</ul>`
              : ''
          }
          ${
            state.accountError.traceId
              ? `<div class="alert__trace">Trace ID: <code>${escapeHtml(state.accountError.traceId)}</code></div>`
              : ''
          }
        </div>`
          : ''
      }

      <div class="kpi-grid">
        <article class="kpi-card">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Saldo actual</span>
            ${
              accountStatusLabel
                ? `<span class="badge badge--account-${escapeHtml(accountStatusKey.toLowerCase())}">${escapeHtml(
                    accountStatusLabel
                  )}</span>`
                : `<span class="badge badge--neutral">Sin datos</span>`
            }
          </div>
          <div class="kpi-card__value tabular-nums">${escapeHtml(balanceText)}</div>
          <div class="kpi-card__meta">
            ${
              account
                ? `${escapeHtml(account.holderName)} · <span class="mono">${escapeHtml(
                    formatIban(account.accountNumber)
                  )}</span>`
                : `Cuenta consultada: <span class="mono">${escapeHtml(state.accountNumber)}</span>`
            }
          </div>
        </article>

        <article class="kpi-card">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Total de movimientos</span>
            <span class="kpi-card__icon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" />
              </svg>
            </span>
          </div>
          <div class="kpi-card__value tabular-nums">${escapeHtml(state.movementsTotal)}</div>
          <div class="kpi-card__meta">
            <span class="text-positive">${creditCount} ingresos</span> ·
            <span class="text-negative">${debitCount} cargos</span> en la vista actual
          </div>
        </article>

        <article class="kpi-card">
          <div class="kpi-card__top">
            <span class="kpi-card__label">Estado del backend</span>
            <button type="button" id="checkHealthBtn" class="btn-link" title="Comprobar conectividad con Spring Boot">
              Comprobar
            </button>
          </div>
          <div class="kpi-card__value kpi-card__value--status">
            <span class="${statusBadgeClass}">
              <span class="dot ${backendOnline ? 'dot--online' : backendChecking ? 'dot--checking' : 'dot--offline'}"></span>
              ${statusLabel}
            </span>
          </div>
          <div class="kpi-card__meta">
            ${
              state.lastSyncAt
                ? `Última sincronización: ${escapeHtml(formatDateTime(state.lastSyncAt))}`
                : 'Spring Boot CoreBank (<code>/api/v1</code>)'
            }
          </div>
        </article>
      </div>
    </section>
  `;
}
