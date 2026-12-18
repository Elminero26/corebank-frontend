/**
 * Escapa texto para evitar inyección HTML al renderizar plantillas.
 */
export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formatea un importe monetario respetando la divisa ISO 4217.
 */
export function formatCurrency(amount, currency = 'EUR') {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '—';
  }
  const numeric = Number(amount);
  try {
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: currency || 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(numeric);
  } catch {
    return `${numeric.toFixed(2)} ${currency || ''}`.trim();
  }
}

/**
 * Formatea una fecha ISO (yyyy-MM-dd) o timestamp ISO-8601 a formato legible ES.
 */
export function formatDate(dateStr) {
  if (!dateStr) return '—';
  // Si viene solo fecha yyyy-MM-dd
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-');
    return `${day}/${month}/${year}`;
  }
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Formatea fecha y hora corta para timestamps (createdAt, startedAt, processedAt).
 */
export function formatDateTime(dateTimeStr) {
  if (!dateTimeStr) return '—';
  const date = new Date(dateTimeStr);
  if (Number.isNaN(date.getTime())) return dateTimeStr;
  return new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

/**
 * Devuelve la fecha actual local en formato yyyy-MM-dd para inputs type="date".
 */
export function getTodayIsoDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formatea un IBAN agrupando en bloques de 4 caracteres para facilitar su lectura.
 */
export function formatIban(iban) {
  if (!iban) return '—';
  return String(iban).replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Parser RFC-4180 ligero para analizar error_report.csv con soporte para comillas y comas escapadas.
 * Cabecera esperada del backend:
 * jobExecutionId,phase,lineNumber,reference,accountNumber,rawInput,errorType,reason,timestamp
 */
export function parseErrorReportCsv(csvText) {
  if (!csvText || !csvText.trim()) {
    return { headers: [], rows: [] };
  }

  const lines = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField);
      lines.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField);
      lines.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    lines.push(currentRow);
  }

  const nonEmptyLines = lines.filter((row) => row.some((cell) => cell.trim() !== ''));
  if (nonEmptyLines.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmptyLines[0].map((h) => h.trim());
  const rows = nonEmptyLines.slice(1).map((cols) => {
    const record = {};
    headers.forEach((header, idx) => {
      record[header] = cols[idx] ?? '';
    });
    return record;
  });

  return { headers, rows };
}
