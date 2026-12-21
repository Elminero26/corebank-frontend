import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, corebankApi, setUnauthorizedHandler } from './api/corebankApi.js';
import { AppShell } from './components/AppShell.jsx';
import { ToastStack } from './components/ToastStack.jsx';
import { ROUTES, useHashRoute } from './hooks/useHashRoute.js';
import {
  buildSessionFromLogin,
  clearStoredSession,
  createDemoSession,
  isSessionExpired,
  loadStoredSession,
  saveSession,
} from './utils/authStorage.js';
import { DEFAULT_ACCOUNT_NUMBER } from './utils/constants.js';
import { resolveErrorMeta } from './utils/errorCatalog.js';
import { formatCurrency } from './utils/formatters.js';
import { BatchReconciliationView } from './views/BatchReconciliationView.jsx';
import { DashboardView } from './views/DashboardView.jsx';
import { LoginView } from './views/LoginView.jsx';
import { OnlineOperationsView } from './views/OnlineOperationsView.jsx';
import { TransfersView } from './views/TransfersView.jsx';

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

  const [session, setSession] = useState(() => loadStoredSession());
  const [loggingIn, setLoggingIn] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [sessionNotice, setSessionNotice] = useState(null);
  const postLoginRouteRef = useRef(ROUTES.DASHBOARD);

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

  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const [transferError, setTransferError] = useState(null);
  const [transferHistory, setTransferHistory] = useState([]);

  const [batchInputResource, setBatchInputResource] = useState('');
  const [runningBatch, setRunningBatch] = useState(false);
  const [loadingBatchDetail, setLoadingBatchDetail] = useState(false);
  const [batchError, setBatchError] = useState(null);
  const [batchSummary, setBatchSummary] = useState(null);
  const [batchHistory, setBatchHistory] = useState([]);
  const [batchRecords, setBatchRecords] = useState([]);
  const [batchErrorReportCsv, setBatchErrorReportCsv] = useState('');

  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef({});

  const dismissToast = useCallback((id) => {
    if (toastTimersRef.current[id]) {
      window.clearTimeout(toastTimersRef.current[id]);
      delete toastTimersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    ({ variant = 'error', title, code, message, durationMs }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const ttl = durationMs ?? (variant === 'success' ? 4200 : 5800);
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, code, message }]);
      toastTimersRef.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, ttl);
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      Object.values(toastTimersRef.current).forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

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
        const list = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.content)
            ? res.content
            : [];
        const total =
          typeof res?.total === 'number'
            ? res.total
            : typeof res?.totalElements === 'number'
              ? res.totalElements
              : list.length;
        setMovements(list);
        setMovementsTotal(total);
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

  // Guarda la ruta solicitada si el usuario aún no está autenticado y redirige a #/login
  useEffect(() => {
    if (!session) {
      if (route !== ROUTES.LOGIN) {
        postLoginRouteRef.current = route;
        navigate(ROUTES.LOGIN);
      }
    } else if (route === ROUTES.LOGIN) {
      navigate(postLoginRouteRef.current || ROUTES.DASHBOARD);
    }
  }, [session, route, navigate]);

  const handleSessionInvalidated = useCallback(
    (noticeMessage) => {
      clearStoredSession();
      setSession(null);
      setAccounts([]);
      setSelectedAccount(null);
      setMovements([]);
      setMovementsTotal(0);
      setTxFeedback(null);
      setTransferError(null);
      setAccountError(null);
      setBatchError(null);
      setSessionNotice(noticeMessage);
      navigate(ROUTES.LOGIN);
    },
    [navigate]
  );

  // Interceptor global de respuestas HTTP 401 Unauthorized
  useEffect(() => {
    setUnauthorizedHandler((apiErr) => {
      handleSessionInvalidated(
        apiErr?.message || 'Tu sesión JWT ha expirado o el token fue rechazado (HTTP 401).'
      );
      pushToast({
        variant: 'validation',
        title: 'Sesión finalizada (HTTP 401)',
        code: apiErr?.code || 'AUTH_SESSION_EXPIRED',
        message: 'Inicia sesión de nuevo para continuar operando.',
      });
    });

    return () => setUnauthorizedHandler(null);
  }, [handleSessionInvalidated, pushToast]);

  // Verificación periódica de expiración del JWT (claim exp)
  useEffect(() => {
    if (!session?.expiresAt) return undefined;
    const interval = window.setInterval(() => {
      if (isSessionExpired(session)) {
        handleSessionInvalidated('Tu token JWT ha expirado. Vuelve a iniciar sesión.');
        pushToast({
          variant: 'validation',
          title: 'Token JWT expirado',
          code: 'JWT_EXPIRED',
          message: 'Por seguridad hemos cerrado tu sesión bancaria.',
        });
      }
    }, 30000);
    return () => window.clearInterval(interval);
  }, [session, handleSessionInvalidated, pushToast]);

  // Carga inicial de cuentas al arrancar sesión autenticada
  useEffect(() => {
    if (!session) return;
    loadAccountsList();
  }, [session, loadAccountsList]);

  // Carga de cuenta activa cuando cambia el IBAN con sesión activa
  useEffect(() => {
    if (!session) return;
    loadSelectedAccount(accountNumber);
  }, [session, accountNumber, loadSelectedAccount]);

  // Carga de movimientos cuando cambia el IBAN o los filtros con sesión activa
  useEffect(() => {
    if (!session) return;
    loadMovements(accountNumber, movementFilters);
  }, [session, accountNumber, movementFilters, loadMovements]);

  const handleLogin = useCallback(
    async ({ username, password, remember }) => {
      setLoggingIn(true);
      setAuthError(null);
      setSessionNotice(null);

      try {
        const res = await corebankApi.login({ username, password });
        const token =
          res?.token ||
          res?.accessToken ||
          res?.jwt ||
          res?.idToken ||
          res?.data?.token ||
          res?.data?.accessToken;

        if (!token) {
          throw new ApiError({
            code: 'AUTH_INVALID_RESPONSE',
            status: 500,
            message:
              'El endpoint de login respondió correctamente pero no devolvió ningún campo token / accessToken / jwt.',
          });
        }

        const nextSession = buildSessionFromLogin({
          token,
          username: res?.username || res?.user?.username || username,
          roles: res?.roles || res?.authorities || res?.user?.roles,
          expiresIn: res?.expiresIn,
          isDemo: false,
        });

        saveSession(nextSession, remember);
        setSession(nextSession);
        markOnline();
        pushToast({
          variant: 'success',
          title: `Bienvenido, ${nextSession.username}`,
          code: 'JWT ACTIVO',
          message: 'Cabecera Authorization: Bearer configurada automáticamente.',
        });
        navigate(postLoginRouteRef.current || ROUTES.DASHBOARD);
      } catch (err) {
        const apiErr = normalizeError(err);
        const meta = resolveErrorMeta(apiErr);
        setAuthError(apiErr);
        pushToast({
          variant: meta.category === 'validation' ? 'validation' : 'business',
          title: meta.title,
          code: `${apiErr.code} (${apiErr.status || 'ERR'})`,
          message: apiErr.message,
        });
      } finally {
        setLoggingIn(false);
      }
    },
    [markOnline, navigate, pushToast]
  );

  const handleDemoLogin = useCallback(
    ({ username, remember }) => {
      const demoSession = createDemoSession(username);
      saveSession(demoSession, remember);
      setSession(demoSession);
      setAuthError(null);
      setSessionNotice(null);
      pushToast({
        variant: 'success',
        title: `Sesión Demo iniciada (${demoSession.username})`,
        code: 'JWT DEMO',
        message: 'Se enviará Authorization: Bearer <token> en cada petición REST.',
      });
      navigate(postLoginRouteRef.current || ROUTES.DASHBOARD);
    },
    [navigate, pushToast]
  );

  const handleLogout = useCallback(() => {
    clearStoredSession();
    setSession(null);
    setAccounts([]);
    setSelectedAccount(null);
    setMovements([]);
    setMovementsTotal(0);
    setTxFeedback(null);
    setTransferError(null);
    setTransferHistory([]);
    setAccountError(null);
    setBatchError(null);
    setSessionNotice(null);
    navigate(ROUTES.LOGIN);
    pushToast({
      variant: 'success',
      title: 'Sesión cerrada correctamente',
      code: 'LOGOUT',
      message: 'El token JWT se ha eliminado del navegador.',
    });
  }, [navigate, pushToast]);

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
        pushToast({
          variant: 'success',
          title: 'Transacción contabilizada',
          code: 'HTTP 201',
          message: `${created.movementType === 'CREDIT' ? '+' : '−'}${formatCurrency(
            created.amount,
            created.currency
          )} · Saldo resultante: ${formatCurrency(created.balanceAfter, created.currency)}`,
        });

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
        const meta = resolveErrorMeta(apiErr);
        setTxFeedback({ type: 'error', error: apiErr });
        pushToast({
          variant: meta.category === 'validation' ? 'validation' : meta.category === 'business' ? 'business' : 'error',
          title: meta.title,
          code: `${apiErr.code} (${apiErr.status || 'ERR'})`,
          message: apiErr.message,
        });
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
    [
      accountNumber,
      movementFilters,
      loadAccountsList,
      loadSelectedAccount,
      loadMovements,
      markOnline,
      pushToast,
    ]
  );

  const handleExecuteTransfer = useCallback(
    async ({
      sourceAccountNumber,
      destinationAccountNumber,
      amount,
      currency,
      concept,
      operationDate,
      channel,
      reference,
      sourceAccountSnapshot,
      destinationAccountSnapshot,
    }) => {
      setSubmittingTransfer(true);
      setTransferError(null);

      try {
        const result = await corebankApi.executeAccountTransfer({
          sourceAccountNumber,
          destinationAccountNumber,
          amount,
          currency,
          concept,
          operationDate,
          channel,
          reference,
        });

        markOnline();

        const receipt = {
          ...result,
          sourceAccount: sourceAccountSnapshot,
          destinationAccount: destinationAccountSnapshot,
        };

        setTransferHistory((prev) => [receipt, ...prev]);

        pushToast({
          variant: 'success',
          title: 'Transferencia completada',
          code: result.transferReference,
          message: `${formatCurrency(result.amount, result.currency)} traspasados y ambos saldos actualizados.`,
        });

        // Refrescamos ambos saldos y el historial de la cuenta activa
        await loadAccountsList();
        await Promise.all([
          loadSelectedAccount(accountNumber),
          loadMovements(accountNumber, movementFilters),
        ]);

        return receipt;
      } catch (err) {
        const apiErr = normalizeError(err);
        const meta = resolveErrorMeta(apiErr);
        setTransferError(apiErr);
        pushToast({
          variant:
            meta.category === 'validation'
              ? 'validation'
              : meta.category === 'business'
                ? 'business'
                : 'error',
          title: meta.title,
          code: `${apiErr.code} (${apiErr.status || 'ERR'})`,
          message: apiErr.message,
        });
        if (apiErr.isNetworkError) {
          setBackendStatus('offline');
        } else {
          setBackendStatus('online');
        }

        // Si hubo compensación Saga, refrescamos saldos e historial para reflejar la reversión
        if (apiErr.code === 'TRANSFER_COMPENSATED') {
          await loadAccountsList();
          await Promise.all([
            loadSelectedAccount(accountNumber),
            loadMovements(accountNumber, movementFilters),
          ]);
        }

        return null;
      } finally {
        setSubmittingTransfer(false);
      }
    },
    [
      accountNumber,
      movementFilters,
      loadAccountsList,
      loadSelectedAccount,
      loadMovements,
      markOnline,
      pushToast,
    ]
  );

  const handleRunBatch = useCallback(async () => {
    if (runningBatch) return;
    setRunningBatch(true);
    setBatchError(null);

    try {
      const resource = batchInputResource.trim() || undefined;
      const summary = await corebankApi.runReconciliation(resource);
      setBatchSummary(summary);
      setBatchHistory((prev) => [
        summary,
        ...prev.filter((item) => item.jobExecutionId !== summary.jobExecutionId),
      ]);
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

      pushToast({
        variant: summary.status === 'COMPLETED' ? 'success' : 'validation',
        title:
          summary.status === 'COMPLETED'
            ? `Job Batch #${summary.jobExecutionId} completado`
            : `Job Batch #${summary.jobExecutionId} finalizado (${summary.status})`,
        code: summary.status,
        message: `OK: ${summary.conciledCount} · KO: ${summary.rejectedCount} · Skip: ${summary.skipCount} · Duplicados: ${summary.duplicateCount}`,
      });

      // Refrescamos cuentas, saldo e historial tras contabilización Batch
      await loadAccountsList();
      await Promise.all([
        loadSelectedAccount(accountNumber),
        loadMovements(accountNumber, movementFilters),
      ]);
    } catch (err) {
      const apiErr = normalizeError(err);
      const meta = resolveErrorMeta(apiErr);
      setBatchError(apiErr);
      pushToast({
        variant: meta.category === 'validation' ? 'validation' : 'error',
        title: meta.title,
        code: `${apiErr.code} (${apiErr.status || 'ERR'})`,
        message: apiErr.message,
      });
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
    pushToast,
  ]);

  const handleLoadBatchExecution = useCallback(
    async (jobExecutionId) => {
      if (loadingBatchDetail || runningBatch) return;
      const cleaned = String(jobExecutionId ?? '').trim();
      if (!cleaned) return;

      setLoadingBatchDetail(true);
      setBatchError(null);

      try {
        const detail = await corebankApi.getReconciliationDetail(cleaned);
        const summary = detail?.summary || null;
        const records = Array.isArray(detail?.records) ? detail.records : [];

        setBatchSummary(summary);
        setBatchRecords(records);
        markOnline();

        if (summary) {
          setBatchHistory((prev) => [
            summary,
            ...prev.filter((item) => item.jobExecutionId !== summary.jobExecutionId),
          ]);
        }

        try {
          const csv = await corebankApi.getErrorReportCsv(cleaned);
          setBatchErrorReportCsv(csv || '');
        } catch {
          setBatchErrorReportCsv('');
        }
      } catch (err) {
        const apiErr = normalizeError(err);
        const meta = resolveErrorMeta(apiErr);
        setBatchError(apiErr);
        pushToast({
          variant: meta.category === 'validation' ? 'validation' : 'error',
          title: meta.title,
          code: `${apiErr.code} (${apiErr.status || 'ERR'})`,
          message: apiErr.message,
        });
        if (apiErr.isNetworkError) {
          setBackendStatus('offline');
        } else {
          setBackendStatus('online');
        }
      } finally {
        setLoadingBatchDetail(false);
      }
    },
    [loadingBatchDetail, runningBatch, markOnline, pushToast]
  );

  if (!session) {
    return (
      <>
        <LoginView
          onLogin={handleLogin}
          onDemoLogin={handleDemoLogin}
          loggingIn={loggingIn}
          authError={authError}
          onClearAuthError={() => setAuthError(null)}
          sessionNotice={sessionNotice}
          onClearSessionNotice={() => setSessionNotice(null)}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      session={session}
      onLogout={handleLogout}
      accounts={accounts}
      accountNumber={accountNumber}
      selectedAccount={selectedAccount}
      loadingAccount={loadingAccount}
      accountError={accountError}
      onDismissAccountError={() => setAccountError(null)}
      movements={movements}
      movementsTotal={movementsTotal}
      backendStatus={backendStatus}
      lastSyncAt={lastSyncAt}
      onSelectAccount={handleSelectAccount}
      onRefreshAll={handleRefreshAll}
      toasts={toasts}
      onDismissToast={dismissToast}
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
          onSelectAccount={handleSelectAccount}
          onCreateMovement={handleCreateMovement}
          submittingTx={submittingTx}
          txFeedback={txFeedback}
          onClearFeedback={() => setTxFeedback(null)}
        />
      )}

      {route === ROUTES.TRANSFERS && (
        <TransfersView
          accounts={accounts}
          activeAccountNumber={accountNumber}
          onExecuteTransfer={handleExecuteTransfer}
          submittingTransfer={submittingTransfer}
          transferError={transferError}
          onClearTransferError={() => setTransferError(null)}
          transferHistory={transferHistory}
        />
      )}

      {route === ROUTES.BATCH && (
        <BatchReconciliationView
          batchInputResource={batchInputResource}
          onChangeBatchInputResource={setBatchInputResource}
          runningBatch={runningBatch}
          loadingBatchDetail={loadingBatchDetail}
          batchError={batchError}
          onDismissBatchError={() => setBatchError(null)}
          batchSummary={batchSummary}
          batchHistory={batchHistory}
          batchRecords={batchRecords}
          batchErrorReportCsv={batchErrorReportCsv}
          onRunBatch={handleRunBatch}
          onLoadBatchExecution={handleLoadBatchExecution}
        />
      )}
    </AppShell>
  );
}
