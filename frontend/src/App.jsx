import { useCallback, useEffect, useState } from 'react';
import { ApiError, corebankApi } from './api/corebankApi.js';
import { AppShell } from './components/AppShell.jsx';
import { ROUTES, useHashRoute } from './hooks/useHashRoute.js';
import { DEFAULT_ACCOUNT_NUMBER } from './utils/constants.js';
import { BatchReconciliationView } from './views/BatchReconciliationView.jsx';
import { DashboardView } from './views/DashboardView.jsx';
import { OnlineOperationsView } from './views/OnlineOperationsView.jsx';

function normalizeError(err) {
  if (err instanceof ApiError) return err;
  return new ApiError({
    code: 'UNEXPECTED_ERROR',
    status: 0,
    message: err?.message || 'Error inesperado en la aplicación cliente',
  });
}

export default function App() {
  const { route, navigate } = useHashRoute();

  const [backendStatus, setBackendStatus] = useState('checking');
  const [lastSyncAt, setLastSyncAt] = useState(null);

  const [accounts, setAccounts] = useState([]);
  const [accountNumber, setAccountNumber] = useState(DEFAULT_ACCOUNT_NUMBER);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [loadingAccount, setLoadingAccount] = useState(false);
  const [accountError, setAccountError] = useState(null);

  const [movements, setMovements] = useState([]);
  const [movementsTotal, setMovementsTotal] = useState(0);
  const [loadingMovements, setLoadingMovements] = useState(false);
  const [movementsError, setMovementsError] = useState(null);
  const [movementFilters, setMovementFilters] = useState({
    movementType: '',
    status: '',
  });

  const [submittingTx, setSubmittingTx] = useState(false);
  const [txFeedback, setTxFeedback] = useState(null);

  const [batchInputResource, setBatchInputResource] = useState('');
  const [runningBatch, setRunningBatch] = useState(false);
  const [batchError, setBatchError] = useState(null);
  const [batchSummary, setBatchSummary] = useState(null);
  const [batchRecords, setBatchRecords] = useState([]);
  const [batchErrorReportCsv, setBatchErrorReportCsv] = useState('');

  const markOnline = useCallback(() => {
    setBackendStatus('online');
    setLastSyncAt(new Date().toISOString());
  }, []);

  const loadAccountsList = useCallback(async () => {
    try {
      const res = await corebankApi.listAccounts();
      setAccounts(Array.isArray(res?.data) ? res.data : []);
      markOnline();
      return true;
    } catch (err) {
      const apiErr = normalizeError(err);
      if (apiErr.isNetworkError) {
        setBackendStatus('offline');
      }
      return false;
    }
  }, [markOnline]);

  const loadSelectedAccount = useCallback(
    async (targetAccount) => {
      setLoadingAccount(true);
      setAccountError(null);
      try {
        const account = await corebankApi.getAccountByNumber(targetAccount);
        setSelectedAccount(account);
        markOnline();
        setAccounts((prev) => {
          const idx = prev.findIndex((a) => a.accountNumber === account.accountNumber);
          if (idx < 0) return prev;
          const next = [...prev];
          next[idx] = account;
          return next;
        });
      } catch (err) {
        const apiErr = normalizeError(err);
        setSelectedAccount(null);
        setAccountError(apiErr);
        if (apiErr.isNetworkError) {
          setBackendStatus('offline');
        } else {
          markOnline();
        }
      } finally {
        setLoadingAccount(false);
      }
    },
    [markOnline]
  );

  const loadMovements = useCallback(
    async (targetAccount, filters) => {
      setLoadingMovements(true);
      setMovementsError(null);
      try {
        const res = await corebankApi.listMovements({
          accountNumber: targetAccount,
          movementType: filters.movementType || undefined,
          status: filters.status || undefined,
        });
        const list = Array.isArray(res?.data) ? res.data : [];
        setMovements(list);
        setMovementsTotal(typeof res?.total === 'number' ? res.total : list.length);
        markOnline();
      } catch (err) {
        const apiErr = normalizeError(err);
        setMovements([]);
        setMovementsTotal(0);
        setMovementsError(apiErr);
        if (apiErr.isNetworkError) {
          setBackendStatus('offline');
        } else {
          setBackendStatus('online');
        }
      } finally {
        setLoadingMovements(false);
      }
    },
    [markOnline]
  );

  // Carga inicial de cuentas al arrancar la app
  useEffect(() => {
    loadAccountsList();
  }, [loadAccountsList]);

  // Carga de cuenta activa cuando cambia el IBAN
  useEffect(() => {
    loadSelectedAccount(accountNumber);
  }, [accountNumber, loadSelectedAccount]);

  // Carga de movimientos cuando cambia el IBAN o los filtros
  useEffect(() => {
    loadMovements(accountNumber, movementFilters);
  }, [accountNumber, movementFilters, loadMovements]);

  const handleSelectAccount = useCallback((nextIban) => {
    setTxFeedback(null);
    setAccountNumber(nextIban);
  }, []);

  const handleRefreshAll = useCallback(async () => {
    setBackendStatus('checking');
    await loadAccountsList();
    await Promise.all([
      loadSelectedAccount(accountNumber),
      loadMovements(accountNumber, movementFilters),
    ]);
  }, [accountNumber, movementFilters, loadAccountsList, loadSelectedAccount, loadMovements]);

  const handleCreateMovement = useCallback(
    async (payload) => {
      setSubmittingTx(true);
      setTxFeedback(null);

      try {
        const created = await corebankApi.createMovement(payload);
        markOnline();
        setTxFeedback({ type: 'success', movement: created });

        const targetAcc = created.accountNumber || accountNumber;
        if (targetAcc !== accountNumber) {
          setAccountNumber(targetAcc);
        }

        await loadAccountsList();
        await Promise.all([
          loadSelectedAccount(targetAcc),
          loadMovements(targetAcc, movementFilters),
        ]);

        return created;
      } catch (err) {
        const apiErr = normalizeError(err);
        setTxFeedback({ type: 'error', error: apiErr });
        if (apiErr.isNetworkError) {
          setBackendStatus('offline');
        } else {
          setBackendStatus('online');
        }
        return null;
      } finally {
        setSubmittingTx(false);
      }
    },
    [accountNumber, movementFilters, loadAccountsList, loadSelectedAccount, loadMovements, markOnline]
  );

  const handleRunBatch = useCallback(async () => {
    if (runningBatch) return;
    setRunningBatch(true);
    setBatchError(null);

    try {
      const resource = batchInputResource.trim() || undefined;
      const summary = await corebankApi.runReconciliation(resource);
      setBatchSummary(summary);
      markOnline();

      const [detailResult, csvResult] = await Promise.allSettled([
        corebankApi.getReconciliationDetail(summary.jobExecutionId),
        corebankApi.getErrorReportCsv(summary.jobExecutionId),
      ]);

      setBatchRecords(
        detailResult.status === 'fulfilled' && Array.isArray(detailResult.value?.records)
          ? detailResult.value.records
          : []
      );
      setBatchErrorReportCsv(csvResult.status === 'fulfilled' ? csvResult.value : '');

      // Refrescamos cuentas, saldo e historial tras contabilización Batch
      await loadAccountsList();
      await Promise.all([
        loadSelectedAccount(accountNumber),
        loadMovements(accountNumber, movementFilters),
      ]);
    } catch (err) {
      const apiErr = normalizeError(err);
      setBatchError(apiErr);
      if (apiErr.isNetworkError) {
        setBackendStatus('offline');
      } else {
        setBackendStatus('online');
      }
    } finally {
      setRunningBatch(false);
    }
  }, [
    runningBatch,
    batchInputResource,
    accountNumber,
    movementFilters,
    loadAccountsList,
    loadSelectedAccount,
    loadMovements,
    markOnline,
  ]);

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      accounts={accounts}
      accountNumber={accountNumber}
      selectedAccount={selectedAccount}
      loadingAccount={loadingAccount}
      accountError={accountError}
      movements={movements}
      movementsTotal={movementsTotal}
      backendStatus={backendStatus}
      lastSyncAt={lastSyncAt}
      onSelectAccount={handleSelectAccount}
      onRefreshAll={handleRefreshAll}
    >
      {route === ROUTES.DASHBOARD && (
        <DashboardView
          accounts={accounts}
          accountNumber={accountNumber}
          movements={movements}
          loadingMovements={loadingMovements}
          batchSummary={batchSummary}
          runningBatch={runningBatch}
          onSelectAccount={handleSelectAccount}
          onNavigate={navigate}
          onRunBatchQuick={handleRunBatch}
        />
      )}

      {route === ROUTES.ONLINE && (
        <OnlineOperationsView
          accountNumber={accountNumber}
          selectedAccount={selectedAccount}
          loadingAccount={loadingAccount}
          movements={movements}
          movementsTotal={movementsTotal}
          loadingMovements={loadingMovements}
          movementsError={movementsError}
          movementFilters={movementFilters}
          onChangeMovementFilters={setMovementFilters}
          onRefreshMovements={() => {
            loadSelectedAccount(accountNumber);
            loadMovements(accountNumber, movementFilters);
          }}
          onCreateMovement={handleCreateMovement}
          submittingTx={submittingTx}
          txFeedback={txFeedback}
          onClearFeedback={() => setTxFeedback(null)}
        />
      )}

      {route === ROUTES.BATCH && (
        <BatchReconciliationView
          batchInputResource={batchInputResource}
          onChangeBatchInputResource={setBatchInputResource}
          runningBatch={runningBatch}
          batchError={batchError}
          batchSummary={batchSummary}
          batchRecords={batchRecords}
          batchErrorReportCsv={batchErrorReportCsv}
          onRunBatch={handleRunBatch}
        />
      )}
    </AppShell>
  );
}
