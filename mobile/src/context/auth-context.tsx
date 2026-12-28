import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { ApiError, apiFetch } from "@/lib/api";
import { clearAuthToken, getAuthToken, saveAuthToken } from "@/lib/auth-storage";
import { registerForPushNotificationsAsync } from "@/lib/notifications";
import type { WorkerLabor, WorkerProfile } from "@/types/mobile-api";

export type LoginResult = { status: "logged_in" } | { status: "needs_registration" };

export type RegisterWorkerInput = {
  dni: string;
  fullName: string;
  phone: string;
  labor: WorkerLabor;
  referredByDni?: string;
};

type AuthContextValue = {
  worker: WorkerProfile | null;
  isLoading: boolean;
  pushRegistered: boolean;
  loginWithDni: (dni: string) => Promise<LoginResult>;
  registerWorker: (input: RegisterWorkerInput) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [worker, setWorker] = useState<WorkerProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pushRegistered, setPushRegistered] = useState(false);

  const syncPushToken = useCallback(async () => {
    const token = await registerForPushNotificationsAsync();
    if (!token) {
      setPushRegistered(false);
      return;
    }

    try {
      await apiFetch("/api/mobile/push-token", {
        method: "POST",
        body: JSON.stringify({
          expoPushToken: token,
          platform: Platform.OS === "ios" ? "ios" : Platform.OS === "web" ? "web" : "android",
          deviceName: Device.modelName ?? Device.deviceName ?? undefined,
        }),
      });
      setPushRegistered(true);
    } catch (err) {
      console.warn("[Push] No se pudo registrar el token en el servidor:", err);
      setPushRegistered(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const storedToken = await getAuthToken();
        if (!storedToken) {
          if (mounted) setIsLoading(false);
          return;
        }
        const data = await apiFetch<{ worker: WorkerProfile }>("/api/mobile/me");
        if (mounted) {
          setWorker(data.worker);
          void syncPushToken();
        }
      } catch {
        await clearAuthToken();
        if (mounted) setWorker(null);
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [syncPushToken]);

  const loginWithDni = useCallback(
    async (dni: string): Promise<LoginResult> => {
      const cleanDni = dni.replace(/\D/g, "").trim();
      try {
        const data = await apiFetch<{ token: string; worker: WorkerProfile }>(
          "/api/mobile/auth/login",
          {
            method: "POST",
            skipAuth: true,
            body: JSON.stringify({ dni: cleanDni }),
          }
        );

        await saveAuthToken(data.token);
        setWorker(data.worker);
        void syncPushToken();
        return { status: "logged_in" };
      } catch (err: unknown) {
        if (
          err instanceof ApiError &&
          err.status === 404 &&
          err.details &&
          typeof err.details === "object" &&
          "code" in err.details &&
          (err.details as { code?: string }).code === "NEEDS_REGISTRATION"
        ) {
          return { status: "needs_registration" };
        }
        throw err;
      }
    },
    [syncPushToken]
  );

  const registerWorker = useCallback(
    async (input: RegisterWorkerInput) => {
      const data = await apiFetch<{ token: string; worker: WorkerProfile }>(
        "/api/mobile/auth/register",
        {
          method: "POST",
          skipAuth: true,
          body: JSON.stringify({
            dni: input.dni.replace(/\D/g, "").trim(),
            fullName: input.fullName.trim(),
            phone: input.phone.replace(/\D/g, "").trim(),
            labor: input.labor,
            referredByDni: input.referredByDni?.replace(/\D/g, "").trim() || null,
          }),
        }
      );

      await saveAuthToken(data.token);
      setWorker(data.worker);
      void syncPushToken();
    },
    [syncPushToken]
  );

  const logout = useCallback(async () => {
    await clearAuthToken();
    setWorker(null);
    setPushRegistered(false);
  }, []);

  return (
    <AuthContext.Provider
      value={{ worker, isLoading, pushRegistered, loginWithDni, registerWorker, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe usarse dentro de AuthProvider");
  }
  return ctx;
}
