import { getActiveToken } from '../utils/authStorage.js';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
export const AUTH_LOGIN_PATH = import.meta.env.VITE_AUTH_LOGIN_PATH || '/v1/auth/login';
const FALLBACK_AUTH_LOGIN_PATH =
  AUTH_LOGIN_PATH === '/v1/auth/login' ? '/api/v1/auth/login' : null;

let unauthorizedHandler = null;

/**
 * Registra un callback global para reaccionar ante respuestas HTTP 401 Unauthorized.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null;
}

/**
 * Error tipado que refleja exactamente el contrato ErrorResponse de GlobalExceptionHandler (@RestControllerAdvice):
 * { code, message, status, error, timestamp, path, traceId, errors: [{ field, message, rejectedValue }] }
 */
export class ApiError extends Error {
  constructor(payload) {
    super(payload.message || 'Error en la comunicación con el backend CoreBank');
    this.name = 'ApiError';
    this.code = payload.code || 'NETWORK_ERROR';
    this.status = payload.status ?? 0;
    this.httpError = payload.error || '';
    this.timestamp = payload.timestamp || null;
    this.path = payload.path || '';
    this.traceId = payload.traceId || null;
    this.errors = Array.isArray(payload.errors) ? payload.errors : [];
    this.isNetworkError = Boolean(payload.isNetworkError);
  }
}

function buildUrl(path, queryParams = {}) {
  const url = `${API_BASE_URL}${path}`;
  const params = new URLSearchParams();
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value).trim());
    }
  });
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function request(path, options = {}) {
  const { method = 'GET', body, query, expectText = false, skipAuth = false } = options;
  const url = buildUrl(path, query);

  const headers = {
    Accept: expectText ? 'text/csv, text/plain, application/json' : 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (!skipAuth) {
    const token = getActiveToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({
      code: 'BACKEND_UNREACHABLE',
      status: 0,
      message:
        'No se puede conectar con el backend CoreBank (puerto 8080). Verifica que Spring Boot esté arrancado.',
      path,
      isNetworkError: true,
    });
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');

  if (!response.ok) {
    let apiError;

    if (isJson) {
      let errorBody = {};
      try {
        errorBody = await response.json();
      } catch {
        errorBody = {};
      }
      apiError = new ApiError({
        code:
          errorBody.code ||
          (response.status === 401
            ? skipAuth
              ? 'AUTH_INVALID_CREDENTIALS'
              : 'AUTH_SESSION_EXPIRED'
            : response.status === 403
              ? 'ASO_FORBIDDEN'
              : `HTTP_${response.status}`),
        message:
          errorBody.message ||
          (response.status === 401
            ? skipAuth
              ? 'Usuario o contraseña incorrectos.'
              : 'Tu sesión JWT ha expirado o el token no es válido.'
            : response.status === 403
              ? 'No tienes permisos suficientes para realizar esta operación.'
              : `Error HTTP ${response.status} (${response.statusText})`),
        status: errorBody.status ?? response.status,
        error: errorBody.error || response.statusText,
        timestamp: errorBody.timestamp,
        path: errorBody.path || path,
        traceId: errorBody.traceId || response.headers.get('X-Correlation-Id'),
        errors: errorBody.errors || [],
      });
    } else {
      const rawText = await response.text().catch(() => '');
      const isProxyDown = response.status >= 502 && response.status <= 504;
      apiError = new ApiError({
        code: isProxyDown
          ? 'BACKEND_UNREACHABLE'
          : response.status === 401
            ? skipAuth
              ? 'AUTH_INVALID_CREDENTIALS'
              : 'AUTH_SESSION_EXPIRED'
            : response.status === 403
              ? 'ASO_FORBIDDEN'
              : `HTTP_${response.status}`,
        message: isProxyDown
          ? 'El backend CoreBank en localhost:8080 no responde (verifica que Spring Boot esté ejecutándose).'
          : response.status === 401
            ? skipAuth
              ? 'Usuario o contraseña incorrectos.'
              : 'Tu sesión JWT ha expirado o el token no es válido.'
            : response.status === 403
              ? 'No tienes permisos suficientes para realizar esta operación.'
              : rawText || `Error HTTP ${response.status} (${response.statusText})`,
        status: response.status,
        error: response.statusText,
        path,
        traceId: response.headers.get('X-Correlation-Id'),
        isNetworkError: isProxyDown,
      });
    }

    if (response.status === 401 && !skipAuth && unauthorizedHandler) {
      unauthorizedHandler(apiError);
    }

    throw apiError;
  }

  if (expectText) {
    return response.text();
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const corebankApi = {
  /**
   * POST /v1/auth/login (con fallback automático a /api/v1/auth/login si el primero devuelve 404).
   */
  async login({ username, password }) {
    const payload = { username, password };
    try {
      return await request(AUTH_LOGIN_PATH, {
        method: 'POST',
        body: payload,
        skipAuth: true,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404 && FALLBACK_AUTH_LOGIN_PATH) {
        return request(FALLBACK_AUTH_LOGIN_PATH, {
          method: 'POST',
          body: payload,
          skipAuth: true,
        });
      }
      throw err;
    }
  },

  /** GET /api/v1/accounts */
  listAccounts() {
    return request('/api/v1/accounts');
  },

  /** GET /api/v1/accounts/{accountNumber} */
  getAccountByNumber(accountNumber) {
    return request(`/api/v1/accounts/${encodeURIComponent(accountNumber.trim())}`);
  },

  /** GET /api/v1/movements?accountNumber=&movementType=&status= (compatible con Pageable futuro) */
  listMovements({ accountNumber, movementType, status, page, size } = {}) {
    return request('/api/v1/movements', {
      query: { accountNumber, movementType, status, page, size },
    });
  },

  /** GET /api/v1/movements/{movementId} */
  getMovementById(movementId) {
    return request(`/api/v1/movements/${encodeURIComponent(movementId.trim())}`);
  },

  /** POST /api/v1/movements */
  createMovement(payload) {
    return request('/api/v1/movements', {
      method: 'POST',
      body: payload,
    });
  },

  /**
   * Orquesta una transferencia real entre dos cuentas sobre POST /api/v1/movements:
   * 1) DEBIT en origen con referencia común TRF-...
   * 2) CREDIT en destino con la misma referencia
   * 3) Si el abono en destino es rechazado por APX, ejecuta asiento compensatorio (Saga) en origen.
   */
  async executeAccountTransfer({
    sourceAccountNumber,
    destinationAccountNumber,
    amount,
    currency,
    concept,
    operationDate,
    channel = 'WEB',
    reference,
  }) {
    const cleanRef =
      (reference && reference.trim()) ||
      `TRF-${String(operationDate || '').replace(/-/g, '') || Date.now().toString().slice(-8)}-${Math.random()
        .toString(36)
        .slice(2, 6)
        .toUpperCase()}`;

    const cleanConcept = String(concept || '').trim();
    const debitConcept = `Transferencia a ${destinationAccountNumber.slice(-8)} · ${cleanConcept}`.slice(
      0,
      140
    );
    const creditConcept = `Transferencia de ${sourceAccountNumber.slice(-8)} · ${cleanConcept}`.slice(
      0,
      140
    );

    const debitMovement = await this.createMovement({
      accountNumber: sourceAccountNumber,
      movementType: 'DEBIT',
      amount,
      currency,
      operationDate,
      valueDate: operationDate,
      concept: debitConcept,
      channel,
      reference: cleanRef,
    });

    try {
      const creditMovement = await this.createMovement({
        accountNumber: destinationAccountNumber,
        movementType: 'CREDIT',
        amount,
        currency,
        operationDate,
        valueDate: operationDate,
        concept: creditConcept,
        channel,
        reference: cleanRef,
      });

      return {
        transferReference: cleanRef,
        executedAt: creditMovement.createdAt || debitMovement.createdAt || new Date().toISOString(),
        amount,
        currency,
        concept: cleanConcept,
        channel,
        operationDate,
        debitMovement,
        creditMovement,
      };
    } catch (creditErr) {
      // Compensación defensiva (patrón Saga): devolvemos los fondos a la cuenta origen
      let compensated = false;
      try {
        await this.createMovement({
          accountNumber: sourceAccountNumber,
          movementType: 'CREDIT',
          amount,
          currency,
          operationDate,
          valueDate: operationDate,
          concept: `Reversión compensatoria (${cleanRef})`.slice(0, 140),
          channel,
          reference: `REV-${cleanRef}`.slice(0, 64),
        });
        compensated = true;
      } catch {
        compensated = false;
      }

      const cause = creditErr instanceof ApiError ? creditErr : null;
      throw new ApiError({
        code: compensated ? 'TRANSFER_COMPENSATED' : cause?.code || 'TRANSFER_PARTIAL_ERROR',
        status: cause?.status ?? 422,
        error: cause?.httpError || 'Unprocessable Content',
        path: '/api/v1/movements',
        traceId: cause?.traceId,
        errors: cause?.errors || [],
        message: compensated
          ? `Abono en cuenta destino rechazado (${cause?.code || 'APX'}): ${
              cause?.message || 'Error en cuenta destino'
            }. Se ejecutó una reversión compensatoria automática sobre la cuenta origen.`
          : `Abono en cuenta destino rechazado (${cause?.code || 'APX'}): ${
              cause?.message || 'Error en cuenta destino'
            }. Revisa los saldos manualmente.`,
      });
    }
  },

  /** POST /api/v1/batch/reconciliation/run?inputResource= */
  runReconciliation(inputResource) {
    return request('/api/v1/batch/reconciliation/run', {
      method: 'POST',
      query: inputResource ? { inputResource } : {},
    });
  },

  /** GET /api/v1/batch/reconciliation/{jobExecutionId} */
  getReconciliationDetail(jobExecutionId) {
    return request(`/api/v1/batch/reconciliation/${encodeURIComponent(jobExecutionId)}`);
  },

  /** GET /api/v1/batch/reconciliation/{jobExecutionId}/error-report */
  getErrorReportCsv(jobExecutionId) {
    return request(`/api/v1/batch/reconciliation/${encodeURIComponent(jobExecutionId)}/error-report`, {
      expectText: true,
    });
  },
};
