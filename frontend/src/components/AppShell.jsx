import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { ROUTES } from '../hooks/useHashRoute.js';
import { formatTimeRemaining } from '../utils/authStorage.js';
import { DEFAULT_ACCOUNT_NUMBER, FALLBACK_SEED_ACCOUNTS } from '../utils/constants.js';
import { formatCurrency } from '../utils/formatters.js';
import { ErrorAlert } from './ErrorAlert.jsx';
import { JwtInspectorModal } from './JwtInspectorModal.jsx';
import { KpiStrip } from './KpiStrip.jsx';
import { ToastStack } from './ToastStack.jsx';

const NAV_ITEMS = [
  {
    route: ROUTES.DASHBOARD,
    label: 'Dashboard',
    hint: 'Visión global',
    icon: LayoutDashboard,
  },
  {
    route: ROUTES.ONLINE,
    label: 'Cuentas y Movimientos',
    hint: 'Capa ASO / APX',
    icon: ArrowLeftRight,
  },
  {
    route: ROUTES.TRANSFERS,
    label: 'Transferencias',
    hint: 'Entre cuentas · APX',
    icon: Send,
  },
  {
    route: ROUTES.BATCH,
    label: 'Conciliación Batch',
    hint: 'Capa LRBA · CSV',
    icon: FileSpreadsheet,
  },
];

const PAGE_META = {
  [ROUTES.DASHBOARD]: {
    title: 'Resumen Bancario',
    subtitle: 'Posición de cuentas, actividad reciente y estado de conciliación del Core',
  },
  [ROUTES.ONLINE]: {
    title: 'Operaciones Online (ASO / APX)',
    subtitle: 'Alta de movimientos en tiempo real con validaciones de contrato y negocio',
  },
  [ROUTES.TRANSFERS]: {
    title: 'Transferencias entre Cuentas',
    subtitle: 'Traspaso inmediato de fondos con actualización de ambos saldos y justificante',
  },
  [ROUTES.BATCH]: {
    title: 'Conciliación Batch (LRBA / Spring Batch)',
    subtitle: 'Ejecución de lotes CSV, SkipPolicy, auditoría e informe error_report.csv',
  },
};

export function AppShell({
  route,
  onNavigate,
  session,
  onLogout,
  accounts,
  accountNumber,
  selectedAccount,
  loadingAccount,
  accountError,
  onDismissAccountError,
  movements,
  movementsTotal,
  backendStatus,
  lastSyncAt,
  onSelectAccount,
  onRefreshAll,
  toasts,
  onDismissToast,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [jwtModalOpen, setJwtModalOpen] = useState(false);
  const [lookupInput, setLookupInput] = useState(accountNumber);

  const userInitials = (session?.username || 'CB')
    .split(/[._\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')
    .slice(0, 2);

  useEffect(() => {
    setLookupInput(accountNumber);
  }, [accountNumber]);

  const displayAccounts = accounts.length > 0 ? accounts : FALLBACK_SEED_ACCOUNTS;
  const isCustomAccount = !displayAccounts.some((a) => a.accountNumber === accountNumber);
  const meta = PAGE_META[route] || PAGE_META[ROUTES.DASHBOARD];

  const backendOnline = backendStatus === 'online';
  const backendChecking = backendStatus === 'checking';

  const handleLookupSubmit = (e) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) return;
    onSelectAccount(cleaned);
  };

  const handleNavClick = (targetRoute) => {
    onNavigate(targetRoute);
    setSidebarOpen(false);
  };

  return (
    <div className="shell">
      {/* Overlay móvil */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar fija estilo banca digital */}
      <aside className={`sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Navegación principal">
        <div className="sidebar__brand">
          <div className="brand">
            <div className="brand__logo" aria-hidden="true">
              <Building2 size={20} />
            </div>
            <div>
              <div className="brand__title">CoreBank Digital</div>
              <div className="brand__subtitle">Simulator · ASO / APX / LRBA</div>
            </div>
          </div>

          <button
            type="button"
            className="sidebar__close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar__nav">
          <div className="sidebar__section-label">Banca Online</div>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                className={`nav-item ${active ? 'is-active' : ''}`}
                onClick={() => handleNavClick(item.route)}
                aria-current={active ? 'page' : undefined}
              >
                <span className="nav-item__icon" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <span className="nav-item__text">
                  <span className="nav-item__label">{item.label}</span>
                  <span className="nav-item__hint">{item.hint}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar__footer">
          {session && (
            <div className="session-card">
              <div className="session-card__user">
                <span className="session-card__avatar" aria-hidden="true">
                  {userInitials}
                </span>
                <div className="session-card__info">
                  <div className="session-card__name">{session.username}</div>
                  <div className="session-card__meta">
                    <span className="mono">{session.roles?.[0] || 'ROLE_OPERATOR'}</span>
                    {session.isDemo && <span className="session-card__demo">DEMO</span>}
                  </div>
                </div>
              </div>

              <div className="session-card__expiry">
                {formatTimeRemaining(session.expiresAt)}
              </div>

              <div className="session-card__actions">
                <button
                  type="button"
                  className="session-btn"
                  onClick={() => setJwtModalOpen(true)}
                  title="Inspeccionar JWT y cabecera Bearer"
                >
                  <KeyRound size={13} />
                  Ver JWT
                </button>
                <button
                  type="button"
                  className="session-btn session-btn--logout"
                  onClick={onLogout}
                  title="Cerrar sesión y eliminar token"
                >
                  <LogOut size={13} />
                  Salir
                </button>
              </div>
            </div>
          )}

          <div className="server-card">
            <div className="server-card__row">
              <span className="server-card__title">Core Backend</span>
              <span className="server-card__badge mono">
                <span
                  className={`dot ${
                    backendOnline
                      ? 'dot--online'
                      : backendChecking
                        ? 'dot--checking'
                        : 'dot--offline'
                  }`}
                />
                {backendChecking ? 'SYNC' : backendOnline ? 'ONLINE' : 'OFFLINE'}
              </span>
            </div>
            <div className="server-card__meta mono">Proxy /api &amp; /v1 → :8080</div>
          </div>
        </div>
      </aside>

      {/* Área principal */}
      <div className="shell__main">
        <header className="header">
          <div className="header__left">
            <button
              type="button"
              className="menu-trigger"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú de navegación"
            >
              <Menu size={20} />
            </button>

            <div>
              <h1 className="header__title">{meta.title}</h1>
              <p className="header__subtitle">{meta.subtitle}</p>
            </div>
          </div>

          <div className="header__actions">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={onRefreshAll}
              disabled={backendChecking}
            >
              <RefreshCw size={14} className={backendChecking ? 'icon-spin' : ''} />
              Sincronizar
            </button>
          </div>
        </header>

        {/* Selector global de cuenta + KPIs */}
        <section className="workspace-bar">
          <div className="workspace-bar__grid">
            <div className="workspace-bar__field">
              <label className="field-label" htmlFor="globalAccountSelect">
                Cuenta activa
              </label>
              <select
                id="globalAccountSelect"
                className="input"
                value={accountNumber}
                onChange={(e) => onSelectAccount(e.target.value)}
              >
                {displayAccounts.map((acc) => {
                  const statusTag = acc.status && acc.status !== 'ACTIVE' ? ` [${acc.status}]` : '';
                  const balanceHint =
                    acc.balance !== null && acc.balance !== undefined
                      ? ` · ${formatCurrency(acc.balance, acc.currency)}`
                      : '';
                  return (
                    <option key={acc.accountNumber} value={acc.accountNumber}>
                      {acc.holderName || 'Cuenta'} — {acc.accountNumber} ({acc.currency})
                      {statusTag}
                      {balanceHint}
                    </option>
                  );
                })}
                {isCustomAccount && (
                  <option value={accountNumber}>Cuenta personalizada — {accountNumber}</option>
                )}
              </select>
            </div>

            <form className="workspace-bar__lookup" onSubmit={handleLookupSubmit} noValidate>
              <label className="field-label" htmlFor="globalAccountInput">
                Consultar ID / IBAN directo
              </label>
              <div className="lookup-row">
                <input
                  id="globalAccountInput"
                  type="text"
                  className="input input--mono"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="ES9121000418450200051332"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="submit"
                  className="btn btn--secondary"
                  disabled={loadingAccount}
                >
                  <Search size={15} />
                  {loadingAccount ? 'Buscando...' : 'Consultar'}
                </button>
              </div>
            </form>
          </div>
        </section>

        <main className="content">
          {accountError && (
            <ErrorAlert
              error={accountError}
              compact
              onDismiss={onDismissAccountError}
              actionLabel={
                accountError.isNetworkError
                  ? 'Reintentar conexión'
                  : accountNumber !== DEFAULT_ACCOUNT_NUMBER
                    ? 'Volver a cuenta principal'
                    : undefined
              }
              onAction={
                accountError.isNetworkError
                  ? onRefreshAll
                  : accountNumber !== DEFAULT_ACCOUNT_NUMBER
                    ? () => onSelectAccount(DEFAULT_ACCOUNT_NUMBER)
                    : undefined
              }
            />
          )}

          <KpiStrip
            accountNumber={accountNumber}
            selectedAccount={selectedAccount}
            accountError={accountError}
            loadingAccount={loadingAccount}
            movements={movements}
            movementsTotal={movementsTotal}
            backendStatus={backendStatus}
            lastSyncAt={lastSyncAt}
            onCheckHealth={onRefreshAll}
          />

          <div className="view-stage">{children}</div>
        </main>

        <footer className="footer">
          <span>CoreBank Simulator · Interfaz Banca Digital</span>
          <span className="mono">React + Vite · Spring Boot ASO / APX &amp; LRBA Batch</span>
        </footer>
      </div>

      <ToastStack toasts={toasts} onDismiss={onDismissToast} />

      <JwtInspectorModal
        session={session}
        isOpen={jwtModalOpen}
        onClose={() => setJwtModalOpen(false)}
      />
    </div>
  );
}
