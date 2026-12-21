const ERROR_CATALOG = {
  // 401 / 403 · Seguridad y Sesión JWT
  AUTH_INVALID_CREDENTIALS: {
    category: 'business',
    badgeLabel: 'Autenticación JWT',
    title: 'Credenciales incorrectas',
    suggestion: 'Comprueba tu usuario y contraseña e inténtalo de nuevo.',
  },
  AUTH_SESSION_EXPIRED: {
    category: 'validation',
    badgeLabel: 'Sesión Expirada',
    title: 'Tu sesión JWT ha caducado o no es válida',
    suggestion: 'Vuelve a iniciar sesión para obtener un nuevo token Bearer.',
  },
  ASO_UNAUTHORIZED: {
    category: 'validation',
    badgeLabel: 'No autorizado',
    title: 'Autenticación requerida',
    suggestion: 'Inicia sesión para enviar la cabecera Authorization: Bearer <token>.',
  },
  ASO_FORBIDDEN: {
    category: 'business',
    badgeLabel: 'Acceso denegado (403)',
    title: 'Permisos insuficientes para esta operación',
    suggestion: 'Tu usuario está autenticado, pero tu rol JWT no tiene acceso a este recurso.',
  },

  // Transferencias entre cuentas (orquestación Saga sobre APX)
  TRANSFER_COMPENSATED: {
    category: 'business',
    badgeLabel: 'Transferencia Revertida (Saga)',
    title: 'Transferencia rechazada en destino y compensada',
    suggestion:
      'El saldo de la cuenta origen ha sido restaurado automáticamente. Verifica que la cuenta destino esté ACTIVA y tenga la misma divisa.',
  },
  TRANSFER_VALIDATION_ERROR: {
    category: 'validation',
    badgeLabel: 'Validación de Transferencia',
    title: 'Revisa los datos de la transferencia',
    suggestion:
      'Selecciona dos cuentas distintas con la misma divisa, un importe positivo y un concepto.',
  },

  // 400 · Validación y contrato ASO
  ASO_VALIDATION_ERROR: {
    category: 'validation',
    badgeLabel: 'Validación ASO',
    title: 'Revisa los campos marcados del formulario',
    suggestion: 'Corrige los campos resaltados en rojo y vuelve a enviar la solicitud.',
  },
  ASO_MALFORMED_REQUEST: {
    category: 'validation',
    badgeLabel: 'Formato JSON inválido',
    title: 'Formato de datos no válido',
    suggestion: 'Verifica que el importe sea numérico, la fecha sea válida y los valores coincidan con el contrato.',
  },
  ASO_INVALID_PARAMETER: {
    category: 'validation',
    badgeLabel: 'Parámetro inválido',
    title: 'Parámetro de consulta no permitido',
    suggestion: 'Comprueba el formato del número de cuenta (10-34 caracteres alfanuméricos en mayúsculas) o los filtros seleccionados.',
  },
  ASO_MISSING_PARAMETER: {
    category: 'validation',
    badgeLabel: 'Parámetro ausente',
    title: 'Falta un parámetro obligatorio',
    suggestion: 'Completa todos los datos requeridos antes de reintentar la operación.',
  },

  // 422 · Reglas de negocio APX
  APX_INSUFFICIENT_FUNDS: {
    category: 'business',
    badgeLabel: 'Regla de Negocio APX',
    title: 'Fondos insuficientes en la cuenta',
    suggestion: 'Reduce el importe del cargo, realiza primero un ingreso (CREDIT) o selecciona una cuenta con mayor saldo disponible.',
  },
  APX_ACCOUNT_INACTIVE: {
    category: 'business',
    badgeLabel: 'Regla de Negocio APX',
    title: 'Cuenta bloqueada o inactiva',
    suggestion: 'Esta cuenta no permite movimientos en su estado actual. Selecciona una cuenta con estado ACTIVA en la cabecera.',
  },
  APX_CURRENCY_MISMATCH: {
    category: 'business',
    badgeLabel: 'Regla de Negocio APX',
    title: 'Divisa incompatible con la cuenta',
    suggestion: 'Utiliza exactamente la misma divisa ISO 4217 configurada en la cuenta de destino (por ejemplo EUR o USD).',
  },

  // 404 · Recursos no encontrados
  APX_ACCOUNT_NOT_FOUND: {
    category: 'not_found',
    badgeLabel: 'Cuenta no encontrada',
    title: 'No existe ninguna cuenta con ese IBAN',
    suggestion: 'Verifica el número de cuenta introducido o vuelve a una de las cuentas registradas en el core.',
  },
  ASO_MOVEMENT_NOT_FOUND: {
    category: 'not_found',
    badgeLabel: 'Movimiento no encontrado',
    title: 'No se encontró el movimiento solicitado',
    suggestion: 'Refresca el historial de movimientos para sincronizar con el estado actual de la base de datos.',
  },
  ASO_RESOURCE_NOT_FOUND: {
    category: 'not_found',
    badgeLabel: 'Ruta inexistente',
    title: 'El recurso solicitado no existe en el backend',
    suggestion: 'Comprueba que la versión del backend CoreBank en el puerto 8080 incluye este endpoint.',
  },
  LRBA_JOB_EXECUTION_NOT_FOUND: {
    category: 'not_found',
    badgeLabel: 'Ejecución Batch no encontrada',
    title: 'No existe esa ejecución de conciliación',
    suggestion: 'Lanza un nuevo Job de conciliación para generar un identificador válido.',
  },
  LRBA_ERROR_REPORT_NOT_FOUND: {
    category: 'not_found',
    badgeLabel: 'Informe no disponible',
    title: 'No se encontró el archivo error_report.csv',
    suggestion: 'Vuelve a ejecutar el Job de conciliación para regenerar el reporte de incidencias.',
  },

  // 400 / 500 · Capa LRBA Batch
  LRBA_INVALID_BATCH_INPUT: {
    category: 'validation',
    badgeLabel: 'Entrada Batch inválida',
    title: 'El fichero CSV indicado no existe o no se puede leer',
    suggestion: 'Deja el campo vacío o restaura el recurso por defecto (classpath:batch/reconciliation-sample.csv).',
  },
  LRBA_JOB_EXECUTION_ERROR: {
    category: 'server',
    badgeLabel: 'Error Spring Batch',
    title: 'Fallo al ejecutar el Job de conciliación',
    suggestion: 'Revisa los logs de Spring Boot usando el Trace ID para diagnosticar el fallo del lote.',
  },

  // 409 · Concurrencia e integridad
  APX_CONCURRENCY_CONFLICT: {
    category: 'conflict',
    badgeLabel: 'Conflicto de concurrencia',
    title: 'La cuenta fue modificada simultáneamente',
    suggestion: 'Refresca el saldo actual y vuelve a intentar la transacción.',
  },
  APX_DATA_INTEGRITY_ERROR: {
    category: 'conflict',
    badgeLabel: 'Integridad de datos',
    title: 'Restricción de integridad incumplida',
    suggestion: 'Comprueba si la referencia externa ya existe o si hay datos duplicados.',
  },

  // 0 / 500 · Red y servidor
  BACKEND_UNREACHABLE: {
    category: 'network',
    badgeLabel: 'Sin conexión',
    title: 'Backend CoreBank no disponible',
    suggestion: 'Arranca tu servidor Spring Boot en el puerto 8080 y pulsa "Sincronizar" o "Reintentar".',
  },
  ASO_INTERNAL_ERROR: {
    category: 'server',
    badgeLabel: 'Error interno',
    title: 'Error interno en la capa ASO / APX',
    suggestion: 'Copia el Trace ID y revisa la traza en la consola de Spring Boot.',
  },
};

export const FIELD_LABELS = {
  username: 'Usuario',
  password: 'Contraseña',
  accountNumber: 'Cuenta (IBAN)',
  movementType: 'Tipo de operación',
  amount: 'Importe',
  currency: 'Divisa',
  operationDate: 'Fecha de operación',
  valueDate: 'Fecha valor',
  concept: 'Concepto',
  channel: 'Canal de origen',
  reference: 'Referencia externa',
  inputResource: 'Recurso CSV',
};

/**
 * Resuelve metadatos visuales y semánticos para cualquier ApiError según ErrorCode o HTTP status.
 */
export function resolveErrorMeta(error) {
  if (!error) {
    return {
      category: 'server',
      badgeLabel: 'Error',
      title: 'Error inesperado',
      suggestion: null,
    };
  }

  if (error.code && ERROR_CATALOG[error.code]) {
    return ERROR_CATALOG[error.code];
  }

  if (error.isNetworkError || error.status === 0) {
    return ERROR_CATALOG.BACKEND_UNREACHABLE;
  }
  if (error.status === 400) {
    return ERROR_CATALOG.ASO_VALIDATION_ERROR;
  }
  if (error.status === 401) {
    return ERROR_CATALOG.AUTH_SESSION_EXPIRED;
  }
  if (error.status === 403) {
    return ERROR_CATALOG.ASO_FORBIDDEN;
  }
  if (error.status === 422) {
    return {
      category: 'business',
      badgeLabel: 'Regla de Negocio APX',
      title: 'Operación rechazada por regla de negocio',
      suggestion: 'Revisa las condiciones de la cuenta y del movimiento antes de reintentar.',
    };
  }
  if (error.status === 404) {
    return {
      category: 'not_found',
      badgeLabel: 'No encontrado',
      title: 'Recurso no encontrado',
      suggestion: 'Comprueba el identificador consultado.',
    };
  }
  if (error.status === 409) {
    return ERROR_CATALOG.APX_CONCURRENCY_CONFLICT;
  }

  return ERROR_CATALOG.ASO_INTERNAL_ERROR;
}

/**
 * Transforma ApiError.errors[] en un mapa indexado por nombre de campo para validación inline.
 */
export function mapFieldErrors(error) {
  const result = {};
  if (!error || !Array.isArray(error.errors)) return result;

  error.errors.forEach((item) => {
    if (!item?.field) return;
    if (!result[item.field]) {
      result[item.field] = {
        message: item.message || 'Valor inválido',
        rejectedValue: item.rejectedValue,
      };
    }
  });

  return result;
}

/**
 * Construye el objeto JSON limpio equivalente al DTO ErrorResponse del backend para inspección técnica.
 */
export function buildRawErrorResponse(error) {
  if (!error) return {};
  return {
    code: error.code,
    message: error.message,
    status: error.status,
    error: error.httpError || undefined,
    timestamp: error.timestamp || undefined,
    path: error.path || undefined,
    traceId: error.traceId || undefined,
    errors: Array.isArray(error.errors) ? error.errors : [],
  };
}
