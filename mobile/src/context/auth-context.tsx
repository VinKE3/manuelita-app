import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Device from "expo-device";
import { apiFetch } from "@/lib/api";
import { clearAuthToken, getAuthToken, saveAuthToken } from "@/lib/auth-storage";
import { registerForPushNotificationsAsync } from "@/lib/notifications";
import type { WorkerProfile } from "@/types/mobile-api";

type AuthContextValue = {
  worker: WorkerProfile | null;
  isLoading: boolean;
  pushRegistered: boolean;
  loginWithDni: (dni: string) => Promise<void>;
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
    async (dni: string) => {
      const cleanDni = dni.replace(/\D/g, "").trim();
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
    },
    [syncPushToken]
  );

  const logout = useCallback(async () => {
    await clearAuthToken();
    setWorker(null);
    setPushRegistered(false);
  }, []);

  return (
    <AuthContext.Provider value={{ worker, isLoading, pushRegistered, loginWithDni, logout }}>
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
