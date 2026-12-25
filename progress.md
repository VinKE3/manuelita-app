# Estado del Proyecto: MVP Conectado a Supabase Listo para Pruebas

## 1. Objetivo General
Demostración real (sin mocks) para RR.HH. del fundo Manuelita (Ica): Dashboard Web desplegable en Vercel + App Android `.apk` en Expo, ambos consultando la misma base de datos Supabase (PostgreSQL + Storage).

## 2. Arquitectura Implementada
- **Esquemas Drizzle (`web/src/db/schema/`):**
  - `admins` (`super_admin` | `admin`, contraseña con `scrypt` + salt aleatorio)
  - `workers` (DNI 8 dígitos único, cultivos `text[]`, habilitado/inactivo, `lastLoginAt`)
  - `convocatorias` (aforo máximo `maxCapacity`, contador atómico `confirmedCount`, `hideWhenFull`, estado `open | full | closed`, flyer opcional)
  - `flyers` (independientes o vinculados a una convocatoria mediante `convocatoriaId`)
  - `convocatoria_confirmations` (único por `(convocatoriaId, workerId)`)
  - `worker_push_tokens` (tokens Expo Push vinculados a trabajadores para notificaciones reales)
- **Subida de flyers compatible con Vercel:** Signed Upload URLs directas a Supabase Storage (`createSignedFlyerUploadUrl` + `uploadFlyerDirectToSupabase`).
- **Aforo atómico:** `confirmWorkerAttendance` y `cancelWorkerAttendance` usan transacciones SQL condicionales para evitar sobrecupos.
- **API Móvil (`/api/mobile/*`):**
  - `POST /api/mobile/auth/login` (login solo por DNI + rate limiter + Bearer token 30 días)
  - `GET /api/mobile/me`
  - `POST /api/mobile/push-token`
  - `GET /api/mobile/feed` (flyers activos + convocatorias filtradas por `hideWhenFull`)
  - `POST` / `DELETE /api/mobile/convocatorias/[id]/confirm`
- **Dashboard Web (`web/src/app/(dashboard)/`):**
  - `/login` (acceso administrativo)
  - `/dashboard/trabajadores` (CRUD, filtros, indicador de push Android)
  - `/dashboard/convocatorias` (Convocatorias + Flyers + subida directa + enviar push + modal de trabajadores confirmados)
  - `/dashboard/admins` (solo `super_admin`: crear y activar/desactivar administradores)
- **App Móvil Android (`mobile/src/app/`):**
  - `/login` (solo DNI 8 dígitos)
  - `/(tabs)` → Convocatorias (flyers destacados, aforo en vivo, botón `CONFIRMAR ASISTENCIA` / `AFORO COMPLETO` / cancelar)
  - `/(tabs)/flyers` → Galería de flyers con caché en disco (`expo-image`) y visor pantalla completa.

## 3. Estado de Módulos
- [x] Esquemas Drizzle + `db:seed` para Super Admin
- [x] Seguridad Zero Trust (`scrypt`, HMAC-SHA256 con `exp`, RBAC `super_admin`/`admin`/`worker`)
- [x] Subida directa de flyers a Supabase Storage (bypass límite 4.5 MB Vercel)
- [x] API Móvil completa + transacciones atómicas de aforo + limpieza de tokens push inválidos
- [x] Dashboard Web moderno (Trabajadores, Flyers y Convocatorias, Administradores)
- [x] App Móvil Expo completa lista para APK
- [ ] Completar `web/.env.local` con credenciales reales de Supabase y crear bucket público `flyers`
- [ ] Ejecutar `npm run db:push` y `npm run db:seed`
- [ ] Desplegar `web/` en Vercel
- [ ] Vincular `eas init` + `google-services.json` (FCM) y compilar `.apk` con `npx eas build -p android --profile preview`

## 4. Tarea Actual
- Conectar Supabase real (`web/.env.local`), correr migración/seed, desplegar en Vercel y compilar el `.apk` de demostración.
