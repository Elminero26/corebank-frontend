import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { AUTH_LOGIN_PATH } from '../api/corebankApi.js';
import { ErrorAlert } from '../components/ErrorAlert.jsx';
import { mapFieldErrors } from '../utils/errorCatalog.js';

export function LoginView({
  onLogin,
  onDemoLogin,
  loggingIn,
  authError,
  onClearAuthError,
  sessionNotice,
  onClearSessionNotice,
}) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (authError) {
      const mapped = mapFieldErrors(authError);
      setFieldErrors(mapped);
      if (mapped.username) {
        usernameRef.current?.focus();
      } else if (mapped.password) {
        passwordRef.current?.focus();
      }
    } else {
      setFieldErrors({});
    }
  }, [authError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loggingIn) return;

    const cleanUser = username.trim();
    const localErrors = {};
    if (!cleanUser) {
      localErrors.username = { message: 'El nombre de usuario es obligatorio' };
    }
    if (!password) {
      localErrors.password = { message: 'La contraseña es obligatoria' };
    }
    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      if (localErrors.username) {
        usernameRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    await onLogin({ username: cleanUser, password, remember });
  };

  const handleDemoAccess = () => {
    onClearAuthError?.();
    onClearSessionNotice?.();
    onDemoLogin({
      username: username.trim() || 'admin.corebank',
      remember,
    });
  };

  return (
    <div className="login-page">
      <div className="login-shell">
        {/* Panel izquierdo corporativo banca digital */}
        <section className="login-brand-panel" aria-label="Información de CoreBank Digital">
          <div className="login-brand-panel__top">
            <div className="brand">
              <div className="brand__logo" aria-hidden="true">
                <Building2 size={22} />
              </div>
              <div>
                <div className="brand__title">CoreBank Digital</div>
                <div className="brand__subtitle">Consola Bancaria · ASO / APX &amp; LRBA</div>
              </div>
            </div>

            <h1 className="login-hero-title">
              Operativa bancaria online y conciliación batch bajo sesión JWT.
            </h1>
            <p className="login-hero-copy">
              Autentícate contra el servicio de seguridad para emitir un token Bearer y enviarlo
              automáticamente en cada operación hacia el core Spring Boot.
            </p>
          </div>

          <div className="login-features">
            <div className="login-feature">
              <ShieldCheck size={17} aria-hidden="true" />
              <div>
                <strong>Cabecera Bearer automática</strong>
                <span>
                  <code>Authorization: Bearer &lt;token&gt;</code> inyectada en cada petición REST.
                </span>
              </div>
            </div>
            <div className="login-feature">
              <KeyRound size={17} aria-hidden="true" />
              <div>
                <strong>Control de expiración y HTTP 401/403</strong>
                <span>Cierre automático ante expiración y alertas semánticas por rol.</span>
              </div>
            </div>
          </div>

          <div className="login-endpoint-pill mono">
            POST {AUTH_LOGIN_PATH} · Proxy → localhost:8080
          </div>
        </section>

        {/* Panel derecho formulario de acceso */}
        <section className="login-form-panel" aria-labelledby="login-heading">
          <div className="login-form-panel__inner">
            <div className="login-form-header">
              <span className="login-eyebrow">Acceso Seguro</span>
              <h2 id="login-heading" className="login-title">
                Iniciar sesión
              </h2>
              <p className="login-subtitle">
                Introduce tus credenciales para acceder al Dashboard, Cuentas/Movimientos y
                Conciliación Batch.
              </p>
            </div>

            {sessionNotice && (
              <div className="alert alert--validation alert--compact" role="status">
                <div className="alert__header">
                  <span className="alert__title-wrap">
                    <AlertCircle size={15} aria-hidden="true" />
                    <strong>{sessionNotice}</strong>
                  </span>
                </div>
              </div>
            )}

            {authError && (
              <ErrorAlert
                error={authError}
                onDismiss={onClearAuthError}
                actionLabel={
                  authError.status === 404 || authError.isNetworkError
                    ? 'Entrar en Modo Demo (JWT local)'
                    : undefined
                }
                onAction={
                  authError.status === 404 || authError.isNetworkError
                    ? handleDemoAccess
                    : undefined
                }
              />
            )}

            <form className="login-form" onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="field-label" htmlFor="loginUsername">
                  Usuario
                </label>
                <div className="input-icon-wrap">
                  <User size={15} className="input-icon-wrap__icon" aria-hidden="true" />
                  <input
                    ref={usernameRef}
                    id="loginUsername"
                    type="text"
                    className={`input input--with-icon ${
                      fieldErrors.username ? 'input--invalid' : ''
                    }`}
                    value={username}
                    onChange={(e) => {
                      if (fieldErrors.username) {
                        setFieldErrors((prev) => ({ ...prev, username: undefined }));
                      }
                      if (authError) onClearAuthError?.();
                      setUsername(e.target.value);
                    }}
                    placeholder="Ej. admin o operator"
                    autoComplete="username"
                    aria-invalid={Boolean(fieldErrors.username)}
                  />
                </div>
                {fieldErrors.username && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {fieldErrors.username.message}
                  </span>
                )}
              </div>

              <div className="form-group">
                <label className="field-label" htmlFor="loginPassword">
                  Contraseña
                </label>
                <div className="input-icon-wrap">
                  <Lock size={15} className="input-icon-wrap__icon" aria-hidden="true" />
                  <input
                    ref={passwordRef}
                    id="loginPassword"
                    type={showPassword ? 'text' : 'password'}
                    className={`input input--with-icon input--with-right-action ${
                      fieldErrors.password ? 'input--invalid' : ''
                    }`}
                    value={password}
                    onChange={(e) => {
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                      if (authError) onClearAuthError?.();
                      setPassword(e.target.value);
                    }}
                    placeholder="Introduce tu contraseña"
                    autoComplete="current-password"
                    aria-invalid={Boolean(fieldErrors.password)}
                  />
                  <button
                    type="button"
                    className="input-right-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <span className="field-error" role="alert">
                    <AlertCircle size={13} aria-hidden="true" />
                    {fieldErrors.password.message}
                  </span>
                )}
              </div>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                <span>
                  Recordar sesión en este navegador{' '}
                  <span className="label-optional">(si no, se limpia al cerrar la pestaña)</span>
                </span>
              </label>

              <button type="submit" className="btn btn--primary btn--full" disabled={loggingIn}>
                {loggingIn ? (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    Autenticando en {AUTH_LOGIN_PATH}...
                  </>
                ) : (
                  <>
                    <LogIn size={16} />
                    Iniciar sesión
                  </>
                )}
              </button>
            </form>

            <div className="login-divider">
              <span>o si el backend aún no tiene Spring Security</span>
            </div>

            <button
              type="button"
              className="btn btn--secondary btn--full"
              onClick={handleDemoAccess}
              disabled={loggingIn}
            >
              <Sparkles size={15} />
              Entrar en Modo Demo (JWT local)
            </button>

            <p className="login-footnote">
              En Modo Demo se genera un JWT estructurado local para probar la cabecera{' '}
              <code>Authorization: Bearer</code> y el inspector de sesión mientras activas{' '}
              <code>POST {AUTH_LOGIN_PATH}</code> en Spring Boot.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
