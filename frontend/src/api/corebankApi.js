const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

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
  const { method = 'GET', body, query, expectText = false } = options;
  const url = buildUrl(path, query);

  const headers = {
    Accept: expectText ? 'text/csv, text/plain, application/json' : 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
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
    if (isJson) {
      let errorBody = {};
      try {
        errorBody = await response.json();
      } catch {
        errorBody = {};
      }
      throw new ApiError({
        code: errorBody.code || `HTTP_${response.status}`,
        message: errorBody.message || `Error HTTP ${response.status} (${response.statusText})`,
        status: errorBody.status ?? response.status,
        error: errorBody.error || response.statusText,
        timestamp: errorBody.timestamp,
        path: errorBody.path || path,
        traceId: errorBody.traceId || response.headers.get('X-Correlation-Id'),
        errors: errorBody.errors || [],
      });
    }

    const rawText = await response.text().catch(() => '');
    const isProxyDown = response.status >= 502 && response.status <= 504;
    throw new ApiError({
      code: isProxyDown ? 'BACKEND_UNREACHABLE' : `HTTP_${response.status}`,
      message: isProxyDown
        ? 'El backend CoreBank en localhost:8080 no responde (verifica que Spring Boot esté ejecutándose).'
        : rawText || `Error HTTP ${response.status} (${response.statusText})`,
      status: response.status,
      error: response.statusText,
      path,
      traceId: response.headers.get('X-Correlation-Id'),
      isNetworkError: isProxyDown,
    });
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
  /** GET /api/v1/accounts */
  listAccounts() {
    return request('/api/v1/accounts');
  },

  /** GET /api/v1/accounts/{accountNumber} */
  getAccountByNumber(accountNumber) {
    return request(`/api/v1/accounts/${encodeURIComponent(accountNumber.trim())}`);
  },

  /** GET /api/v1/movements?accountNumber=&movementType=&status= */
  listMovements({ accountNumber, movementType, status } = {}) {
    return request('/api/v1/movements', {
      query: { accountNumber, movementType, status },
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
