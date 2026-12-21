# CoreBank Digital · Frontend (React + Vite)

Interfaz de banca online construida con **React + Vite** para probar y demostrar el backend **CoreBank Simulator** (Spring Boot: Capa **ASO / APX** REST + Capa **LRBA / Spring Batch**).

## Requisitos previos

- **Node.js 18+** (recomendado 20/22)
- Backend **CoreBank Simulator** ejecutándose en `http://localhost:8080`

## Arranque rápido

Desde la carpeta `frontend`:

```bash
cd frontend
npm install
npm run dev
```

O directamente desde la raíz del repositorio (`C:\CoreBank Frontend`):

```bash
npm run install:frontend
npm run dev
```

Abre la URL que muestre Vite en consola (por defecto `http://localhost:5173`).

Para compilar y previsualizar producción:

```bash
npm run build
npm run preview
```

## Vistas y navegación

La aplicación usa un **App Shell tipo banca digital** con barra lateral fija (responsive en móvil) y enrutado por hash para conservar la vista al recargar (`F5`):

- `#/login` — **Login JWT:** autenticación contra `POST /v1/auth/login` (con fallback a `/api/v1/auth/login` y Modo Demo JWT local opcional), guardado de sesión en `sessionStorage`/`localStorage` e inyección automática de `Authorization: Bearer <token>`.
- `#/dashboard` — **Dashboard (Resumen Bancario):** tarjetas clicables de todas las cuentas bancarias, KPIs en cabecera, accesos rápidos, últimos 5 movimientos y estado del último Job Batch.
- `#/operaciones` — **Cuentas y Movimientos (ASO / APX):** formulario de *Nueva Transacción* (`POST /api/v1/movements`) con visualización de errores de `@RestControllerAdvice` (`code`, `status`, `traceId`, `errors[]`) e *Historial de Movimientos* (`GET /api/v1/movements`) con buscador y filtros.
- `#/transferencias` — **Transferencias entre Cuentas:** selector de cuenta origen y destino, proyección en vivo de ambos saldos, orquestación `DEBIT` + `CREDIT` con referencia común `TRF-*` y compensación defensiva Saga, refresco automático de saldos y justificante imprimible/copiable.
- `#/batch` — **Conciliación Batch (LRBA / Spring Batch):** ejecución de `reconciliationJob` (`POST /api/v1/batch/reconciliation/run`), tarjetas de métricas (`Procesados OK`, `Omitidos / Error (Skip)`, `Total`), tabla y consola raw de `error_report.csv` con descarga, y auditoría completa (`reconciliation_records`).

## Endpoints del backend conectados

| Módulo | Método y Ruta | Uso en la interfaz |
| --- | --- | --- |
| Seguridad (JWT) | `POST /v1/auth/login` | Inicio de sesión JWT (fallback automático a `/api/v1/auth/login`) e inyección `Authorization: Bearer <token>` |
| Cuentas (ASO/APX) | `GET /api/v1/accounts` | Tarjetas del Dashboard, selector de cuentas y estado Online/Offline |
| Cuentas (ASO/APX) | `GET /api/v1/accounts/{accountNumber}` | KPI de saldo actual y estado operativo (`ACTIVE`/`BLOCKED`) |
| Movimientos (ASO/APX) | `POST /api/v1/movements` | Formulario **Nueva Transacción** |
| Movimientos (ASO/APX) | `GET /api/v1/movements` | Actividad reciente y tabla **Historial de Movimientos** |
| Conciliación (LRBA) | `POST /api/v1/batch/reconciliation/run` | Botón **Ejecutar Job de Conciliación** |
| Conciliación (LRBA) | `GET /api/v1/batch/reconciliation/{jobExecutionId}` | Auditoría fila por fila (`CONCILED`, `DUPLICATE`, `REJECTED`) |
| Conciliación (LRBA) | `GET /api/v1/batch/reconciliation/{jobExecutionId}/error-report` | Tabla, consola raw y descarga de `error_report.csv` |

## Cuentas semilla para demo técnica

- `ES9121000418450200051332` · Cuenta Operativa Principal (`1000.00 EUR`, `ACTIVE`) — **por defecto**
- `ES7921000813610123456789` · Cuenta Nómina Secundaria (`50.00 EUR`, `ACTIVE`) — probar `422 APX_INSUFFICIENT_FUNDS`
- `ES1021000418450200099999` · Cuenta Bloqueada (`500.00 EUR`, `BLOCKED`) — probar `422 APX_ACCOUNT_INACTIVE`
- `US64SVBKUS6S3300958879` · Cuenta Divisa USD (`2500.00 USD`, `ACTIVE`) — probar `422 APX_CURRENCY_MISMATCH`

## CORS y Proxy local

[vite.config.js](./vite.config.js) incluye un proxy (`/api` → `http://localhost:8080`) para evitar errores CORS en desarrollo sin modificar el backend.

Si necesitas llamadas cross-origin directas (`VITE_API_BASE_URL=http://localhost:8080`), puedes añadir esta configuración opcional en tu backend dentro de `com.experis.demo.aso.config`:

```java
package com.experis.demo.aso.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins("http://localhost:5173", "http://localhost:4173")
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .exposedHeaders("X-Correlation-Id", "Content-Disposition", "Location");
    }
}
```
