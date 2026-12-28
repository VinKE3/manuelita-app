# Estado del Proyecto: MVP Pulido y Completo (Web + Android + OTA)

## 1. Objetivo General
Demostración real (sin mocks) para RR.HH. del fundo Manuelita (Ica): Dashboard Web en Vercel + App Android `.apk` en Expo (con actualizaciones OTA `expo-updates`), ambos consultando la misma base de datos Supabase (PostgreSQL + Storage).

## 2. Funcionalidades Implementadas
- **Tema claro único corporativo** en Web y Móvil (`#2E7D32`, texto oscuro alto contraste, tipografía grande para 30–45 años).
- **Dashboard Web (`/dashboard/`):**
  - `Trabajadores`: CRUD, filtros (`Todos`, `Activos`, `Nuevos (App)`, `Inactivos`), distribución rápida por labor, indicador de push, seguimiento **Referido por** (`referredByDni` / nombre) e **Importación masiva desde Excel / CSV** con plantilla descargable y vista previa.
  - `Flyers y Convocatorias`: convocatorias semanales (7 días) con aforo atómico, **compresión automática a WebP** en el cliente antes de subir directo a Supabase Storage, auditoría de **último push enviado** (fecha + cantidad de dispositivos), modal de confirmados con **Descargar Excel (`.xlsx`)** y **Copiar para WhatsApp**.
  - `Administradores` (solo `super_admin`): gestión de cuentas `admin` / `super_admin`.
  - Auto-refresco silencioso en vivo cada **8 s** + botón manual.
- **App Móvil Android (`mobile/`):**
  - Login solo por DNI (8 dígitos) + **auto-registro** para nuevos trabajadores (`Nombre`, `Teléfono`, `Labor`: `Poda | Raleo | Cosecha | Otras Labores`, + campo opcional **DNI de quien te invitó**).
  - Filtro rápido **`Todas` vs `Confirmadas (N)`**.
  - Botón **`CONFIRMAR ASISTENCIA`** con **Pase Digital / Ticket con Código QR** (`MANUELITA|<id>|<dni>`) al confirmar.
  - Regla semanal (7 días) con bloqueo de doble confirmación + **`COMPARTIR POR WHATSAPP`** y **`MOSTRAR CÓDIGO QR`** (enlace `/descargar?ref=DNI`).
  - Botón directo **`¿Dudas? Escribir a RR.HH.`** por WhatsApp.
  - Auto-refresco al enfocar pestaña, volver de segundo plano, recibir push y cada 15 s.
  - Actualizaciones OTA (`expo-updates` canal `preview`).

## 3. Verificación
- `web/`: `npx tsc --noEmit` exit 0, `npm run build` exit 0 (0 advertencias CSS, 14 rutas).
- `mobile/`: `npx tsc --noEmit` exit 0, `npx expo config --type public` exit 0.
- Unit tests (`bulkImportWorkersSchema`, `mobileRegisterSchema`, `rangesOverlap`): exit 0.
- Supabase: columnas `workers.referred_by_dni`, `convocatorias.last_push_sent_at/count`, `flyers.last_push_sent_at/count` creadas y verificadas.

## 4. Despliegue
- `web/`: `https://manuelita-app.vercel.app` (deploy automático desde `origin/main`).
- `mobile/`: actualizaciones JS/UI enviadas por `eas update --channel preview`.
