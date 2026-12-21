const STORAGE_KEY = 'corebank_jwt_session_v1';

function decodeBase64Url(segment) {
  if (!segment) return null;
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), '=');
    const binary = window.atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const jsonStr = new TextDecoder().decode(bytes);
    return JSON.parse(jsonStr);
  } catch {
    return null;
  }
}

function encodeBase64Url(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

/**
 * Decodifica header y payload de un JWT estándar (sin verificación criptográfica en cliente).
 */
export function decodeJwt(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const header = decodeBase64Url(parts[0]);
  const payload = decodeBase64Url(parts[1]);
  if (!header || !payload) return null;
  return { header, payload, signature: parts[2] };
}

/**
 * Extrae roles normalizados desde el payload JWT o respuesta de login.
 */
function extractRoles(payload, responseRoles) {
  const source = responseRoles ?? payload?.roles ?? payload?.authorities ?? payload?.scope;
  if (Array.isArray(source)) {
    return source
      .map((item) => (typeof item === 'string' ? item : item?.authority || item?.role))
      .filter(Boolean);
  }
  if (typeof source === 'string' && source.trim()) {
    return source
      .split(/[\s,]+/)
      .map((r) => r.trim())
      .filter(Boolean);
  }
  return ['ROLE_OPERATOR'];
}

/**
 * Comprueba si la sesión/JWT ha expirado.
 */
export function isSessionExpired(session) {
  if (!session?.token) return true;
  if (!session.expiresAt) return false;
  return Date.now() >= session.expiresAt;
}

/**
 * Construye un objeto de sesión normalizado a partir del token devuelto por el backend.
 */
export function buildSessionFromLogin({ token, username, roles, expiresIn, isDemo = false }) {
  const decoded = decodeJwt(token);
  const payload = decoded?.payload || {};

  let expiresAt = null;
  if (typeof payload.exp === 'number') {
    expiresAt = payload.exp * 1000;
  } else if (typeof expiresIn === 'number' && expiresIn > 0) {
    expiresAt = Date.now() + expiresIn * 1000;
  }

  return {
    token,
    username: username || payload.sub || payload.username || payload.preferred_username || 'operator',
    roles: extractRoles(payload, roles),
    issuedAt: typeof payload.iat === 'number' ? payload.iat * 1000 : Date.now(),
    expiresAt,
    isDemo: Boolean(isDemo),
  };
}

/**
 * Genera un JWT estructurado local únicamente para el Modo Demo en entrevistas
 * cuando el backend todavía no expone /v1/auth/login.
 */
export function createDemoSession(username = 'admin.corebank') {
  const nowSec = Math.floor(Date.now() / 1000);
  const expSec = nowSec + 60 * 60; // 1 hora
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = {
    sub: username.trim() || 'admin.corebank',
    iss: 'corebank-simulator-demo',
    roles: ['ROLE_OPERATOR', 'ROLE_BATCH_ADMIN'],
    iat: nowSec,
    exp: expSec,
    demo: true,
  };
  const signature = 'demo-local-signature-not-verified';
  const token = `${encodeBase64Url(header)}.${encodeBase64Url(payload)}.${signature}`;
  return buildSessionFromLogin({
    token,
    username: payload.sub,
    roles: payload.roles,
    isDemo: true,
  });
}

export function loadStoredSession() {
  try {
    const raw =
      window.sessionStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.token || isSessionExpired(parsed)) {
      clearStoredSession();
      return null;
    }
    return parsed;
  } catch {
    clearStoredSession();
    return null;
  }
}

export function saveSession(session, remember = false) {
  clearStoredSession();
  const target = remember ? window.localStorage : window.sessionStorage;
  target.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredSession() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Fallback silencioso
  }
}

export function getActiveToken() {
  const session = loadStoredSession();
  return session?.token || null;
}

export function formatTimeRemaining(expiresAt) {
  if (!expiresAt) return 'Sesión activa';
  const diffMs = expiresAt - Date.now();
  if (diffMs <= 0) return 'Expirado';
  const totalMin = Math.ceil(diffMs / 60000);
  if (totalMin < 60) return `Expira en ${totalMin} min`;
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `Expira en ${hours}h ${mins}m` : `Expira en ${hours}h`;
}
