# Estado del Proyecto: Scaffold Inicial Completado

## 1. Objetivo General
Plataforma web administrativa y app móvil Android (`.apk`) para reclutamiento semanal/mensual de trabajadores (destajo/cosecha de uva, arándanos, etc.) del fundo en Ica, con login solo por DNI, visualización de convocatorias y flyers, y notificaciones push.

## 2. Decisiones Técnicas Clave
- **Estructura:** Dos apps independientes (`web/` y `mobile/`) sin `npm workspaces` para evitar conflictos de React / Metro bundler.
- **Web (`web/`):** Next.js 16.5.3 (App Router) + TypeScript + Tailwind CSS v4 + shadcn/ui + Sonner + Drizzle ORM (`prepare: false` para Supabase Pooler).
- **Base de Datos y Storage:** Supabase PostgreSQL + Supabase Storage (bucket `flyers`) con helper server-only (`web/src/lib/supabase/server.ts`).
- **Seguridad:**
  - `crypto.ts`: 100% Web Crypto API (sin `Buffer`), con `exp` obligatorio en tokens firmados y verificación de expiración.
  - `proxy.ts` (Next.js 16): permite `/api/public`, `/api/health` y `/api/mobile/*` sin redirección HTML; devuelve `401` JSON para rutas API privadas; valida rol `admin` en `/admin` y `/api/admin`.
  - `mobile-auth.ts`: autenticación `Authorization: Bearer <token>` con rol `worker`.
  - `action-guard.ts` / `get-client-ip.ts` / `rate-limit.ts`: importando tipos compartidos desde `crypto.ts`.
- **Móvil (`mobile/`):** Expo SDK 58 + Expo Router + `expo-secure-store` + `expo-notifications` + `expo-device` + `expo-image` + `@react-native-async-storage/async-storage` + `zod` + `lucide-react-native` + `eas.json` configurado para `buildType: "apk"`.
- **Notificaciones Push:** `web/src/lib/notifications/expo-push.ts` con `expo-server-sdk`.

## 3. Estado de Módulos
- [x] Scaffold `web/` (Next.js 16, Drizzle, Supabase JS, Expo Server SDK, shadcn/ui)
- [x] Corrección de los 4 errores detectados en `init-master.sh` (`SessionPayload`, `Buffer` en Edge, bypass de `/api/mobile` y `/api/public` en proxy, `exp` en tokens)
- [x] Scaffold `mobile/` (Expo SDK 58, `eas.json` APK, helpers de auth/API/push)
- [x] Documentación raíz (`README.md`, `.cursorrules`, `.gitignore`, `package.json`)
- [ ] Configurar credenciales reales de Supabase en `web/.env.local` y crear bucket `flyers`
- [ ] Definir esquemas Drizzle en `web/src/db/schema/` (`workers`, `crops`, `convocatorias`, `flyers`, `worker_push_tokens`)
- [ ] Implementar endpoints `/api/mobile/*` (login por DNI, convocatorias, flyers, registro de push token)
- [ ] Implementar pantallas del Panel Admin en `web/` y pantallas de la App en `mobile/`
- [ ] Configurar `eas init` y `google-services.json` (FCM) para compilar `.apk` con push

## 4. Tarea Actual
- Conectar credenciales reales de Supabase en `web/.env.local` y diseñar los esquemas Drizzle del dominio.

## 5. Bloqueos / Notas
- En `web/`, el comando `shadcn@latest add ... form ...` usa la versión 4.x de shadcn (no instaló `form.tsx`; usar `react-hook-form` + `zod` + componentes `Input`/`Textarea` directamente o crear un wrapper propio).
- En entorno Serverless multi-instancia (Vercel), migrar `rate-limit.ts` a `@upstash/ratelimit`.
