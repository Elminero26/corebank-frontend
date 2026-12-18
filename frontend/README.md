# CoreBank Simulator · Frontend

Interfaz web ligera construida con **Vite + JavaScript (ES Modules)** para probar y demostrar el backend **CoreBank Simulator** (Spring Boot: Capa **ASO / APX** REST + Capa **LRBA / Spring Batch**).

## Requisitos previos

- **Node.js 18+** (recomendado 20/22)
- Backend **CoreBank Simulator** ejecutándose en `http://localhost:8080`

## Arranque rápido

```bash
cd frontend
npm install
npm run dev
```

Abre la URL que muestre Vite en consola (por defecto `http://localhost:5173`).

Para compilar una versión de producción:

```bash
npm run build
npm run preview
```

## Endpoints del backend conectados

| Módulo | Método y Ruta | Uso en la interfaz |
| --- | --- | --- |
| Cuentas (ASO/APX) | `GET /api/v1/accounts` | Selector de cuentas y comprobación de estado Online/Offline |
| Cuentas (ASO/APX) | `GET /api/v1/accounts/{accountNumber}` | Tarjeta KPI de saldo actual y estado operativo |
| Movimientos (ASO/APX) | `POST /api/v1/movements` | Formulario **Nueva Transacción** (muestra alertas `ErrorResponse` de `@RestControllerAdvice`) |
| Movimientos (ASO/APX) | `GET /api/v1/movements` | Tabla **Historial de Movimientos** con filtros por cuenta, tipo y estado |
| Conciliación (LRBA) | `POST /api/v1/batch/reconciliation/run` | Botón **Ejecutar Job de Conciliación** (`reconciliationJob`) |
| Conciliación (LRBA) | `GET /api/v1/batch/reconciliation/{jobExecutionId}` | Auditoría fila por fila (`CONCILED`, `DUPLICATE`, `REJECTED`) |
| Conciliación (LRBA) | `GET /api/v1/batch/reconciliation/{jobExecutionId}/error-report` | Tabla, consola raw y descarga de `error_report.csv` |

## Cuentas semilla útiles para la demo técnica

- `ES9121000418450200051332` · Cuenta Operativa Principal (`1000.00 EUR`, `ACTIVE`) — **por defecto**
- `ES7921000813610123456789` · Cuenta Nómina Secundaria (`50.00 EUR`, `ACTIVE`) — ideal para provocar `422 APX_INSUFFICIENT_FUNDS`
- `ES1021000418450200099999` · Cuenta Bloqueada (`500.00 EUR`, `BLOCKED`) — ideal para provocar `422 APX_ACCOUNT_INACTIVE`
- `US64SVBKUS6S3300958879` · Cuenta Divisa USD (`2500.00 USD`, `ACTIVE`) — ideal para provocar `422 APX_CURRENCY_MISMATCH` enviando `EUR`

## CORS y Proxy local

El proyecto incluye un proxy en `vite.config.js` (`/api` → `http://localhost:8080`), por lo que en desarrollo local **funciona sin modificar el backend ni sufrir errores de CORS**.

Si deseas consumir la API directamente desde otro origen (configurando `VITE_API_BASE_URL=http://localhost:8080` en `.env`), añade esta clase opcional en tu backend dentro de `com.experis.demo.aso.config`:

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
