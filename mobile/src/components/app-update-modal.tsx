import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as Updates from "expo-updates";
import { AlertCircle, Download, RefreshCw, Sparkles } from "lucide-react-native";
import { apiFetch } from "@/lib/api";
import { compareSemver, getInstalledAppVersion } from "@/lib/version";
import type { MobileVersionResponse } from "@/types/mobile-api";

const CHECK_INTERVAL_MS = 60_000;

type NativeUpdateInfo = {
  installedVersion: string;
  latestVersion: string;
  apkDownloadUrl: string;
  message: string | null;
  mandatory: boolean;
};

export function AppUpdateModal() {
  const { isUpdateAvailable, isUpdatePending, isDownloading, downloadProgress } =
    Updates.useUpdates();

  const [nativeUpdate, setNativeUpdate] = useState<NativeUpdateInfo | null>(null);
  const [nativeDismissed, setNativeDismissed] = useState(false);

  const [otaAvailable, setOtaAvailable] = useState(false);
  const [otaDismissed, setOtaDismissed] = useState(false);
  const [isApplyingOta, setIsApplyingOta] = useState(false);
  const [wantsReloadOnPending, setWantsReloadOnPending] = useState(false);
  const [otaError, setOtaError] = useState<string | null>(null);

  const lastCheckRef = useRef<number>(0);
  const checkingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkForUpdates = useCallback(async (force = false) => {
    if (checkingRef.current) return;
    const now = Date.now();
    if (!force && lastCheckRef.current > 0 && now - lastCheckRef.current < CHECK_INTERVAL_MS) {
      return;
    }

    checkingRef.current = true;
    lastCheckRef.current = now;

    try {
      // 1. Verificar si existe una nueva versión nativa del APK
      try {
        const versionInfo = await apiFetch<MobileVersionResponse>("/api/mobile/version", {
          skipAuth: true,
        });
        const installedVersion = getInstalledAppVersion();
        const isOutdated = compareSemver(installedVersion, versionInfo.latestNativeVersion) < 0;

        if (mountedRef.current) {
          if (isOutdated) {
            const mandatory = compareSemver(installedVersion, versionInfo.minNativeVersion) < 0;
            setNativeUpdate({
              installedVersion,
              latestVersion: versionInfo.latestNativeVersion,
              apkDownloadUrl: versionInfo.apkDownloadUrl,
              message: versionInfo.message,
              mandatory,
            });
          } else {
            setNativeUpdate(null);
          }
        }
      } catch {
        // Sin conexión o error temporal: no bloquear el uso de la app
      }

      // 2. Verificar si existe una actualización OTA (solo en builds con expo-updates activo)
      if (!__DEV__ && Updates.isEnabled) {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (mountedRef.current && check.isAvailable) {
            setOtaAvailable(true);
          }
        } catch {
          // Sin conexión o límite de peticiones: ignorar silenciosamente
        }
      }
    } finally {
      checkingRef.current = false;
    }
  }, []);

  useEffect(() => {
    void checkForUpdates(true);

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void checkForUpdates(false);
      }
    });

    return () => subscription.remove();
  }, [checkForUpdates]);

  useEffect(() => {
    if (!wantsReloadOnPending || !isUpdatePending) return;

    let cancelled = false;
    async function reloadNow() {
      try {
        await Updates.reloadAsync();
      } catch {
        if (!cancelled && mountedRef.current) {
          setWantsReloadOnPending(false);
          setIsApplyingOta(false);
          setOtaError(
            "No se pudo reiniciar la aplicación para aplicar la actualización. Intenta nuevamente."
          );
        }
      }
    }

    void reloadNow();
    return () => {
      cancelled = true;
    };
  }, [wantsReloadOnPending, isUpdatePending]);

  const handleDownloadApk = useCallback(async () => {
    if (!nativeUpdate) return;
    try {
      await Linking.openURL(nativeUpdate.apkDownloadUrl);
    } catch {
      Alert.alert(
        "No se pudo abrir el enlace",
        `Abre manualmente en tu navegador:\n${nativeUpdate.apkDownloadUrl}`
      );
    }
  }, [nativeUpdate]);

  const handleApplyOta = useCallback(async () => {
    setOtaError(null);
    setIsApplyingOta(true);

    try {
      if (isUpdatePending) {
        await Updates.reloadAsync();
        return;
      }

      if (isDownloading) {
        setWantsReloadOnPending(true);
        return;
      }

      await Updates.fetchUpdateAsync();
      await Updates.reloadAsync();
    } catch {
      if (mountedRef.current) {
        setIsApplyingOta(false);
        setWantsReloadOnPending(false);
        setOtaError(
          "No se pudo descargar la actualización. Verifica tu conexión e intenta nuevamente."
        );
      }
    }
  }, [isDownloading, isUpdatePending]);

  const showNativeModal = Boolean(nativeUpdate && (!nativeDismissed || nativeUpdate.mandatory));
  const showOtaModal =
    !showNativeModal &&
    !__DEV__ &&
    Updates.isEnabled &&
    !otaDismissed &&
    (isUpdateAvailable || isUpdatePending || otaAvailable || isApplyingOta);

  if (!showNativeModal && !showOtaModal) {
    return null;
  }

  const hasDeterminateProgress =
    typeof downloadProgress === "number" && downloadProgress > 0 && downloadProgress <= 1;
  const progressPercent = hasDeterminateProgress ? Math.round(downloadProgress * 100) : 0;

  if (showNativeModal && nativeUpdate) {
    return (
      <Modal
        visible
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => {
          if (!nativeUpdate.mandatory) {
            setNativeDismissed(true);
          }
        }}
      >
        <View style={styles.overlay}>
          <View style={styles.card}>
            <View style={styles.iconBadge}>
              <Download size={28} color="#2e7d32" />
            </View>

            <Text style={styles.title}>Nueva versión disponible</Text>

            <View style={styles.versionPill}>
              <Text style={styles.versionPillText}>
                Versión actual v{nativeUpdate.installedVersion} → Nueva v{nativeUpdate.latestVersion}
              </Text>
            </View>

            <Text style={styles.description}>
              {nativeUpdate.message ??
                "Hay una nueva versión de Manuelita Convocatorias lista para instalar con mejoras importantes."}
            </Text>

            <Pressable style={styles.primaryBtn} onPress={() => void handleDownloadApk()}>
              <Download size={18} color="#ffffff" />
              <Text style={styles.primaryBtnText}>DESCARGAR ACTUALIZACIÓN</Text>
            </Pressable>

            {!nativeUpdate.mandatory ? (
              <Pressable style={styles.secondaryBtn} onPress={() => setNativeDismissed(true)}>
                <Text style={styles.secondaryBtnText}>Más tarde</Text>
              </Pressable>
            ) : (
              <Text style={styles.mandatoryHint}>
                Esta actualización es obligatoria para continuar usando la aplicación.
              </Text>
            )}
          </View>
        </View>
      </Modal>
    );
  }

  const isBusy = isApplyingOta || isDownloading;
  const titleText = isBusy
    ? isUpdatePending
      ? "Aplicando actualización..."
      : "Descargando actualización..."
    : isUpdatePending
      ? "Actualización lista"
      : "Nueva actualización disponible";

  const descriptionText = isBusy
    ? "Espera un momento mientras preparamos la app de Fundo Manuelita. No cierres esta ventana."
    : isUpdatePending
      ? "Ya descargamos las últimas mejoras de la app de Fundo Manuelita. Toca el botón para aplicarla en segundos."
      : "Hay mejoras listas para la app de Fundo Manuelita. Se descargará y aplicará automáticamente en pocos segundos.";

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isApplyingOta) {
          setOtaDismissed(true);
        }
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconBadge}>
            {isBusy ? (
              <ActivityIndicator size="large" color="#2e7d32" />
            ) : isUpdatePending ? (
              <RefreshCw size={28} color="#2e7d32" />
            ) : (
              <Sparkles size={28} color="#2e7d32" />
            )}
          </View>

          <Text style={styles.title}>{titleText}</Text>

          <Text style={styles.description}>{descriptionText}</Text>

          {isBusy && hasDeterminateProgress ? (
            <View style={styles.progressContainer}>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
              </View>
              <Text style={styles.progressLabel}>{progressPercent}%</Text>
            </View>
          ) : null}

          {otaError ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={18} color="#b91c1c" />
              <Text style={styles.errorBannerText}>{otaError}</Text>
            </View>
          ) : null}

          {!isBusy ? (
            <>
              <Pressable style={styles.primaryBtn} onPress={() => void handleApplyOta()}>
                <RefreshCw size={18} color="#ffffff" />
                <Text style={styles.primaryBtnText}>ACTUALIZAR AHORA</Text>
              </Pressable>

              <Pressable style={styles.secondaryBtn} onPress={() => setOtaDismissed(true)}>
                <Text style={styles.secondaryBtnText}>Más tarde</Text>
              </Pressable>
            </>
          ) : !isApplyingOta ? (
            <Pressable style={styles.primaryBtn} onPress={() => void handleApplyOta()}>
              <RefreshCw size={18} color="#ffffff" />
              <Text style={styles.primaryBtnText}>APLICAR AL TERMINAR</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    padding: 24,
    alignItems: "center",
    gap: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  iconBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#e8f5e9",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
    textAlign: "center",
  },
  versionPill: {
    borderRadius: 99,
    backgroundColor: "#e8f5e9",
    borderWidth: 1,
    borderColor: "#bbf7d0",
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  versionPillText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#1b5e20",
  },
  description: {
    fontSize: 15,
    lineHeight: 22,
    color: "#475569",
    textAlign: "center",
  },
  progressContainer: {
    width: "100%",
    gap: 6,
    marginTop: 2,
  },
  progressTrack: {
    width: "100%",
    height: 10,
    borderRadius: 99,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 99,
    backgroundColor: "#2e7d32",
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: "#2e7d32",
    textAlign: "center",
  },
  errorBanner: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    color: "#b91c1c",
    fontWeight: "500",
  },
  primaryBtn: {
    width: "100%",
    height: 50,
    borderRadius: 12,
    backgroundColor: "#2e7d32",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
  },
  primaryBtnText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  secondaryBtn: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: "#475569",
    fontSize: 15,
    fontWeight: "600",
  },
  mandatoryHint: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
});
