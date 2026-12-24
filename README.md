# Manuelita — Convocatorias y Flyers (Ica)

Plataforma compuesta por dos apps independientes en un mismo repositorio:

- **`web/`**: Panel Admin Web + API Backend (Next.js 16 App Router, TypeScript, Tailwind v4, shadcn/ui, Drizzle ORM, Supabase Postgres & Storage, `expo-server-sdk`).
- **`mobile/`**: App móvil Android `.apk` para trabajadores (Expo SDK 58, React Native, Expo Router, `expo-secure-store`, `expo-notifications`, `expo-image`, EAS Build).

> **Nota:** `web/` y `mobile/` mantienen sus propios `node_modules` (sin `npm workspaces`) para evitar conflictos entre React / Next.js y Metro bundler de Expo.

---

## 1. Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. En **Project Settings → Database**, copia el **Transaction Pooler** connection string (puerto `6543`). Drizzle ya está configurado con `prepare: false` en `web/src/db/index.ts`.
3. En **Storage**, crea un bucket público llamado `flyers` (para servir flyers comprimidos de forma directa a la web y al APK).
4. En **Project Settings → API**, copia:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (solo backend, nunca cliente ni móvil)
5. Completa `web/.env.local` (basado en `web/.env.example`) con tus credenciales reales y un `AUTH_SECRET` aleatorio de al menos 32 caracteres.

---

## 2. Ejecutar Backend y Panel Web (`web/`)

Desde la raíz del repo:

```bash
npm run dev:web
```

Comandos de base de datos (Drizzle):

```bash
npm run db:generate   # Genera migraciones SQL en web/src/db/migrations
npm run db:push       # Empuja esquemas directamente a Supabase Postgres
npm run db:studio     # Abre Drizzle Studio
```

Endpoint de prueba: `GET http://localhost:3000/api/health`

---

## 3. Ejecutar App Móvil (`mobile/`)

1. Configura `mobile/.env` (basado en `mobile/.env.example`):
   - **Emulador Android:** `EXPO_PUBLIC_API_URL=http://10.0.2.2:3000`
   - **Celular físico (misma Wi-Fi):** `EXPO_PUBLIC_API_URL=http://TU_IP_LOCAL:3000`
   - **Producción:** `EXPO_PUBLIC_API_URL=https://tu-dominio.com`
2. Inicia Expo:

```bash
npm run dev:mobile
```

---

## 4. Notificaciones Push (FCM) y Build del `.apk`

1. Inicia sesión en Expo y vincula el proyecto para obtener el `projectId`:
   ```bash
   cd mobile
   npx eas init
   ```
2. Crea un proyecto en Firebase Console y registra la app Android con package **`com.manuelita.trabajadores`**.
3. Descarga `google-services.json`, colócalo en `mobile/google-services.json` (está en `.gitignore` para no subirlo a Git) o configúralo como EAS Secret/File, y añade en `mobile/app.json` bajo `expo.android`:
   ```json
   "googleServicesFile": "./google-services.json"
   ```
4. Sube la clave de Firebase (FCM V1 Service Account JSON) en Expo EAS Credentials para que `expo-server-sdk` entregue notificaciones push a los APK instalados.
5. Compila el `.apk` instalable directo:
   ```bash
   cd mobile
   npx eas build -p android --profile preview
   ```
