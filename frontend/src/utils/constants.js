export const DEFAULT_ACCOUNT_NUMBER = 'ES9121000418450200051332';

export const DEFAULT_BATCH_RESOURCE = 'classpath:batch/reconciliation-sample.csv';

export const FALLBACK_SEED_ACCOUNTS = [
  {
    accountNumber: 'ES9121000418450200051332',
    holderName: 'Cuenta Operativa Principal',
    currency: 'EUR',
    balance: null,
    status: 'ACTIVE',
  },
  {
    accountNumber: 'ES7921000813610123456789',
    holderName: 'Cuenta Nómina Secundaria',
    currency: 'EUR',
    balance: null,
    status: 'ACTIVE',
  },
  {
    accountNumber: 'ES1021000418450200099999',
    holderName: 'Cuenta Bloqueada de Prueba',
    currency: 'EUR',
    balance: null,
    status: 'BLOCKED',
  },
  {
    accountNumber: 'US64SVBKUS6S3300958879',
    holderName: 'Cuenta Divisa USD',
    currency: 'USD',
    balance: null,
    status: 'ACTIVE',
  },
];

export const ORIGIN_CHANNELS = [
  { value: 'WEB', label: 'WEB · Banca Digital' },
  { value: 'MOBILE', label: 'MOBILE · App Móvil' },
  { value: 'ATM', label: 'ATM · Cajero Automático' },
  { value: 'BRANCH', label: 'BRANCH · Oficina' },
];

export const ACCOUNT_STATUS_LABELS = {
  ACTIVE: 'Activa',
  BLOCKED: 'Bloqueada',
  CLOSED: 'Cerrada',
};

export const MOVEMENT_TYPE_LABELS = {
  CREDIT: 'Ingreso',
  DEBIT: 'Cargo',
};

export const MOVEMENT_STATUS_LABELS = {
  POSTED: 'Contabilizado',
  PENDING: 'Pendiente',
  REJECTED: 'Rechazado',
};

export const RECONCILIATION_STATUS_LABELS = {
  CONCILED: 'Conciliado',
  DUPLICATE: 'Duplicado',
  REJECTED: 'Rechazado',
};
