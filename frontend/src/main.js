import './styles/main.css';
import { ApiError, corebankApi } from './api/corebankApi.js';
import { renderBatchPanel } from './components/batchPanel.js';
import { renderHeaderAndKpis } from './components/headerKpis.js';
import { renderOnlineOperations } from './components/onlineOps.js';
import { DEFAULT_ACCOUNT_NUMBER } from './utils/constants.js';
import { getTodayIsoDate } from './utils/formatters.js';

const state = {
  activeTab: 'all', // 'all' | 'online' | 'batch'
  backendStatus: 'checking', // 'checking' | 'online' | 'offline'
  lastSyncAt: null,

  accounts: [],
  accountNumber: DEFAULT_ACCOUNT_NUMBER,
  selectedAccount: null,
  loadingAccount: false,
  accountError: null,

  movements: [],
  movementsTotal: 0,
  loadingMovements: false,
  movementsError: null,
  movementFilters: {
    movementType: '',
    status: '',
  },

  txForm: {
    accountNumber: DEFAULT_ACCOUNT_NUMBER,
    movementType: 'CREDIT',
    amount: '',
    currency: 'EUR',
    operationDate: getTodayIsoDate(),
    concept: '',
    channel: 'WEB',
    reference: '',
  },
  submittingTx: false,
  txFeedback: null, // { type: 'success', movement } | { type: 'error', error }

  batchInputResource: '',
  runningBatch: false,
  batchError: null,
  batchSummary: null,
  batchRecords: [],
  batchErrorReportCsv: '',
  batchViewTab: 'incidents', // 'incidents' | 'console' | 'audit'
};

const appRoot = document.querySelector('#app');

function normalizeError(err) {
  if (err instanceof ApiError) return err;
  return new ApiError({
    code: 'UNEXPECTED_ERROR',
    status: 0,
    message: err?.message || 'Error inesperado en la aplicación cliente',
  });
}

function render() {
  const showOnline = state.activeTab === 'all' || state.activeTab === 'online';
  const showBatch = state.activeTab === 'all' || state.activeTab === 'batch';

  appRoot.innerHTML = `
    <div class="app-shell">
      ${renderHeaderAndKpis(state)}

      <main class="container main-content">
        ${showOnline ? renderOnlineOperations(state) : ''}
        ${showBatch ? renderBatchPanel(state) : ''}
      </main>

      <footer class="footer">
        <div class="container footer__inner">
          <span>CoreBank Simulator · Interfaz de demostración técnica</span>
          <span class="mono">Spring Boot 4 · ASO / APX REST · LRBA Spring Batch</span>
        </div>
      </footer>
    </div>
  `;

  bindEvents();
}

function bindEvents() {
  // Navegación por vistas
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activeTab = btn.dataset.tab;
      render();
    });
  });

  // Botón de comprobación de estado del backend
  document.querySelector('#checkHealthBtn')?.addEventListener('click', () => {
    refreshAllData();
  });

  // Selector desplegable de cuentas
  document.querySelector('#accountSelect')?.addEventListener('change', (e) => {
    const selectedIban = e.target.value;
    selectAccount(selectedIban);
  });

  // Input manual de cuenta / IBAN
  document.querySelector('#customAccountForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.querySelector('#accountInput');
    const iban = (input?.value || '').trim();
    if (!iban) return;
    selectAccount(iban);
  });

  // Formulario Nueva Transacción (sincronizamos estado sin re-renderizar en cada tecla)
  const txForm = document.querySelector('#transactionForm');
  if (txForm) {
    txForm.querySelectorAll('input[name="movementType"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.txForm.movementType = e.target.value;
        // Actualizamos clases visuales del control segmentado sin perder foco
        txForm.querySelectorAll('.segmented__option').forEach((opt) => {
          opt.classList.remove('is-selected-credit', 'is-selected-debit');
        });
        const parentLabel = e.target.closest('.segmented__option');
        parentLabel?.classList.add(
          e.target.value === 'CREDIT' ? 'is-selected-credit' : 'is-selected-debit'
        );
      });
    });

    const syncField = (selector, key, transform = (v) => v) => {
      txForm.querySelector(selector)?.addEventListener('input', (e) => {
        state.txForm[key] = transform(e.target.value);
      });
    };

    syncField('#txAccountNumber', 'accountNumber');
    syncField('#txAmount', 'amount');
    syncField('#txCurrency', 'currency', (v) => v.toUpperCase());
    syncField('#txConcept', 'concept');
    syncField('#txOperationDate', 'operationDate');
    syncField('#txReference', 'reference');
    txForm.querySelector('#txChannel')?.addEventListener('change', (e) => {
      state.txForm.channel = e.target.value;
    });

    txForm.addEventListener('submit', handleCreateMovement);
  }

  // Filtros y botón refrescar del Historial de Movimientos
  document.querySelector('#movementTypeFilter')?.addEventListener('change', (e) => {
    state.movementFilters.movementType = e.target.value;
    loadMovements();
  });

  document.querySelector('#movementStatusFilter')?.addEventListener('change', (e) => {
    state.movementFilters.status = e.target.value;
    loadMovements();
  });

  document.querySelector('#refreshMovementsBtn')?.addEventListener('click', () => {
    loadAccountAndMovements();
  });

  // Controles de Conciliación Batch
  document.querySelector('#batchResourceInput')?.addEventListener('input', (e) => {
    state.batchInputResource = e.target.value;
  });

  document.querySelector('#runBatchBtn')?.addEventListener('click', handleRunBatch);

  document.querySelectorAll('[data-batch-tab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      state.batchViewTab = tabBtn.dataset.batchTab;
      render();
    });
  });

  document.querySelector('#downloadErrorReportBtn')?.addEventListener('click', handleDownloadCsv);
}

async function selectAccount(accountNumber) {
  state.accountNumber = accountNumber;
  state.txForm.accountNumber = accountNumber;
  state.txFeedback = null;

  const known = state.accounts.find((a) => a.accountNumber === accountNumber);
  if (known?.currency) {
    state.txForm.currency = known.currency;
  }

  await loadAccountAndMovements();
}

async function loadAccountsList() {
  try {
    const res = await corebankApi.listAccounts();
    state.accounts = Array.isArray(res?.data) ? res.data : [];
    state.backendStatus = 'online';
    state.lastSyncAt = new Date().toISOString();
    return true;
  } catch (err) {
    const apiErr = normalizeError(err);
    if (apiErr.isNetworkError) {
      state.backendStatus = 'offline';
    }
    return false;
  }
}

async function loadSelectedAccount() {
  state.loadingAccount = true;
  state.accountError = null;
  render();

  try {
    const account = await corebankApi.getAccountByNumber(state.accountNumber);
    state.selectedAccount = account;
    state.backendStatus = 'online';
    state.lastSyncAt = new Date().toISOString();

    if (account?.currency && state.txForm.accountNumber === account.accountNumber) {
      state.txForm.currency = account.currency;
    }

    // Actualizamos el saldo en el listado en memoria para mantener el selector sincronizado
    const idx = state.accounts.findIndex((a) => a.accountNumber === account.accountNumber);
    if (idx >= 0) {
      state.accounts[idx] = account;
    }
  } catch (err) {
    const apiErr = normalizeError(err);
    state.selectedAccount = null;
    state.accountError = apiErr;
    if (apiErr.isNetworkError) {
      state.backendStatus = 'offline';
    } else {
      // Un 400 o 404 significa que el backend respondió correctamente
      state.backendStatus = 'online';
      state.lastSyncAt = new Date().toISOString();
    }
  } finally {
    state.loadingAccount = false;
    render();
  }
}

async function loadMovements() {
  state.loadingMovements = true;
  state.movementsError = null;
  render();

  try {
    const res = await corebankApi.listMovements({
      accountNumber: state.accountNumber,
      movementType: state.movementFilters.movementType || undefined,
      status: state.movementFilters.status || undefined,
    });
    state.movements = Array.isArray(res?.data) ? res.data : [];
    state.movementsTotal = typeof res?.total === 'number' ? res.total : state.movements.length;
    state.backendStatus = 'online';
    state.lastSyncAt = new Date().toISOString();
  } catch (err) {
    const apiErr = normalizeError(err);
    state.movements = [];
    state.movementsTotal = 0;
    state.movementsError = apiErr;
    if (apiErr.isNetworkError) {
      state.backendStatus = 'offline';
    } else {
      state.backendStatus = 'online';
    }
  } finally {
    state.loadingMovements = false;
    render();
  }
}

async function loadAccountAndMovements() {
  await Promise.all([loadSelectedAccount(), loadMovements()]);
}

async function refreshAllData() {
  state.backendStatus = 'checking';
  render();
  await loadAccountsList();
  await loadAccountAndMovements();
}

async function handleCreateMovement(e) {
  e.preventDefault();
  if (state.submittingTx) return;

  state.submittingTx = true;
  state.txFeedback = null;
  render();

  const rawAmount = String(state.txForm.amount ?? '').trim();
  const parsedAmount = rawAmount === '' ? null : Number(rawAmount);

  const payload = {
    accountNumber: String(state.txForm.accountNumber || '').trim(),
    movementType: state.txForm.movementType || null,
    amount: Number.isNaN(parsedAmount) ? null : parsedAmount,
    currency: String(state.txForm.currency || '').trim().toUpperCase(),
    operationDate: state.txForm.operationDate || null,
    valueDate: state.txForm.operationDate || null,
    concept: String(state.txForm.concept || '').trim(),
    channel: state.txForm.channel || '',
    reference: String(state.txForm.reference || '').trim() || null,
  };

  try {
    const created = await corebankApi.createMovement(payload);
    state.backendStatus = 'online';
    state.lastSyncAt = new Date().toISOString();
    state.txFeedback = { type: 'success', movement: created };

    // Limpiamos importe, concepto y referencia para facilitar una siguiente operación
    state.txForm.amount = '';
    state.txForm.concept = '';
    state.txForm.reference = '';

    // Si el usuario operó sobre la cuenta seleccionada o sobre otra existente, sincronizamos cabecera y tabla
    if (created.accountNumber && created.accountNumber !== state.accountNumber) {
      state.accountNumber = created.accountNumber;
    }

    await loadAccountsList();
    await loadAccountAndMovements();
  } catch (err) {
    const apiErr = normalizeError(err);
    state.txFeedback = { type: 'error', error: apiErr };
    if (apiErr.isNetworkError) {
      state.backendStatus = 'offline';
    } else {
      state.backendStatus = 'online';
    }
  } finally {
    state.submittingTx = false;
    render();
  }
}

async function handleRunBatch() {
  if (state.runningBatch) return;

  state.runningBatch = true;
  state.batchError = null;
  render();

  try {
    const inputResource = state.batchInputResource.trim() || undefined;
    const summary = await corebankApi.runReconciliation(inputResource);
    state.batchSummary = summary;
    state.backendStatus = 'online';
    state.lastSyncAt = new Date().toISOString();

    const [detailResult, csvResult] = await Promise.allSettled([
      corebankApi.getReconciliationDetail(summary.jobExecutionId),
      corebankApi.getErrorReportCsv(summary.jobExecutionId),
    ]);

    state.batchRecords =
      detailResult.status === 'fulfilled' && Array.isArray(detailResult.value?.records)
        ? detailResult.value.records
        : [];

    state.batchErrorReportCsv = csvResult.status === 'fulfilled' ? csvResult.value : '';

    // La conciliación contabiliza movimientos reales en APX: refrescamos saldos e historial automáticamente
    await loadAccountsList();
    await loadAccountAndMovements();
  } catch (err) {
    const apiErr = normalizeError(err);
    state.batchError = apiErr;
    if (apiErr.isNetworkError) {
      state.backendStatus = 'offline';
    } else {
      state.backendStatus = 'online';
    }
  } finally {
    state.runningBatch = false;
    render();
  }
}

function handleDownloadCsv() {
  if (!state.batchErrorReportCsv) return;
  const blob = new Blob([state.batchErrorReportCsv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const execSuffix = state.batchSummary?.jobExecutionId
    ? `_exec_${state.batchSummary.jobExecutionId}`
    : '';
  link.href = url;
  link.download = `error_report${execSuffix}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// Arranque inicial
render();
refreshAllData();
