# Manuelita — Convocatorias y Flyers (Ica)

Plataforma real conectada a una sola base de datos **Supabase (PostgreSQL + Storage)**:

- **`web/`**: Panel Admin RR.HH. + API Backend desplegable en **Vercel** (Next.js 16 App Router, TypeScript, Tailwind v4, shadcn/ui, Drizzle ORM, Supabase Postgres & Storage, `expo-server-sdk`).
- **`mobile/`**: App móvil Android `.apk` para trabajadores (Expo SDK 58, React Native, Expo Router, `expo-secure-store`, `expo-notifications`, `expo-image`, EAS Build).

> **Sin datos mockeados:** todo se guarda y consulta en vivo desde Supabase.

---

## 1. Configurar Supabase (PostgreSQL + Storage)

1. Crea un proyecto en [Supabase](https://supabase.com/).
2. En **Project Settings → Database**, copia la URL de **Transaction Pooler** (puerto `6543`). Drizzle ya usa `prepare: false`.
3. En **Storage**, crea un bucket **público** llamado `flyers`.
   - Asegúrate de que la subida mediante **Signed Upload URL** funcione correctamente (ya se genera desde el servidor con `SUPABASE_SERVICE_ROLE_KEY`).
4. En **Project Settings → API**, copia `Project URL` y `service_role` key.
5. Completa `web/.env.local` (basado en `web/.env.example`) con tus credenciales reales y un `AUTH_SECRET` de mínimo 32 caracteres.

---

## 2. Crear tablas y Super Admin inicial

Desde la raíz del repo:

```bash
npm run db:push    # Crea todas las tablas y enums en Supabase
npm run db:seed    # Crea la cuenta Super Admin (idempotente)
```

Credenciales por defecto del seed (puedes sobrescribirlas en `web/.env.local`):
- **Correo:** `superadmin@manuelita.pe` (`SEED_SUPER_ADMIN_EMAIL`)
- **Contraseña:** `Manuelita2026!` (`SEED_SUPER_ADMIN_PASSWORD`)

> Una vez dentro del panel, el **Super Admin** verá la pestaña **Administradores** para crear cuentas de RR.HH. (`admin`) o más `super_admin`.

---

## 3. Ejecutar y desplegar `web/` en Vercel

En local:

```bash
npm run dev:web
```

En **Vercel**:
1. Importa el repositorio y define **Root Directory** = `web`.
2. Configura las variables de entorno en Vercel:
   - `DATABASE_URL`
   - `AUTH_SECRET`
   - `NEXT_PUBLIC_APP_URL` (ej. `https://manuelita-demo.vercel.app`)
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=flyers`
   - `EXPO_ACCESS_TOKEN` (opcional)
3. Despliega y comprueba `https://tu-proyecto.vercel.app/api/health`.

> **Importante:** Las imágenes de flyers se suben **directamente del navegador a Supabase Storage** mediante URL firmada (`requestFlyerUploadAction`), evitando el límite de 4.5 MB de Vercel.

---

## 4. Probar la app móvil y compilar el `.apk` con Push reales

1. En `mobile/.env`, apunta a tu backend desplegado en Vercel (o IP local para pruebas en Wi-Fi):
   ```env
   EXPO_PUBLIC_API_URL=https://tu-proyecto.vercel.app
   ```
2. Vincula el proyecto con Expo EAS para obtener el `projectId`:
   ```bash
   cd mobile
   npx eas init
   ```
3. Configura **Firebase Cloud Messaging (FCM)** gratis para push reales en Android:
   - Crea un proyecto en Firebase Console y registra la app Android con package **`com.manuelita.trabajadores`**.
   - Descarga `google-services.json`, guárdalo en `mobile/google-services.json` (ignorado en Git) o como archivo de EAS, y añade `"googleServicesFile": "./google-services.json"` bajo `expo.android` en `mobile/app.json`.
   - Sube la clave privada de **FCM V1 Service Account JSON** en las credenciales Android de tu proyecto en Expo/EAS.
4. Compila el `.apk` instalable directo:
   ```bash
   cd mobile
   npx eas build -p android --profile preview
   ```
5. Instala el `.apk` en el celular Android de demostración, ingresa con un DNI creado en la pestaña **Trabajadores** del panel web, acepta permisos de notificación y prueba:
   - Publicar un flyer / convocatoria con push desde el panel web.
   - Pulsar **CONFIRMAR ASISTENCIA** en el celular y verificar el contador en vivo en **Ver confirmados** del panel web.
   - Al llegar al `maxCapacity` (aforo máximo), la convocatoria se marca como `AFORO LLENO` (se deshabilita el botón o se oculta en la app según el check configurado).
