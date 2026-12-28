import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import * as Notifications from "expo-notifications";
import QRCode from "react-native-qrcode-svg";
import {
  BellRing,
  Calendar,
  CheckCircle2,
  LogOut,
  MapPin,
  MessageCircle,
  QrCode,
  Share2,
  Ticket,
  Users,
  X,
} from "lucide-react-native";
import { useAuth } from "@/context/auth-context";
import { ApiError, apiFetch } from "@/lib/api";
import { mobileEnv } from "@/lib/env";
import type {
  ConfirmAttendanceResponse,
  MobileConvocatoria,
  MobileFeedResponse,
  MobileFlyer,
} from "@/types/mobile-api";

const AUTO_REFRESH_MS = 15000;
const RRHH_WHATSAPP = process.env.EXPO_PUBLIC_RRHH_WHATSAPP ?? "51978659351";

export default function ConvocatoriasScreen() {
  const { worker, pushRegistered, logout } = useAuth();
  const [flyers, setFlyers] = useState<MobileFlyer[]>([]);
  const [convocatorias, setConvocatorias] = useState<MobileConvocatoria[]>([]);
  const [filterMode, setFilterMode] = useState<"all" | "confirmed">("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);
  const [qrModal, setQrModal] = useState<{ url: string; title: string } | null>(null);
  const [passItem, setPassItem] = useState<MobileConvocatoria | null>(null);

  const loadFeed = useCallback(async (isRefresh = false, silent = false) => {
    try {
      if (isRefresh && !silent) setRefreshing(true);
      const data = await apiFetch<MobileFeedResponse>("/api/mobile/feed");
      setFlyers(data.flyers);
      setConvocatorias(data.convocatorias);
    } catch (err: unknown) {
      if (!silent) {
        const msg =
          err instanceof ApiError ? err.message : "No se pudieron cargar las convocatorias.";
        Alert.alert("Error", msg);
      }
    } finally {
      setLoading(false);
      if (!silent) setRefreshing(false);
    }
  }, []);

  // Recarga automática al enfocar pestaña, cada 15s mientras está visible
  useFocusEffect(
    useCallback(() => {
      void loadFeed(false, true);
      const timer = setInterval(() => {
        void loadFeed(false, true);
      }, AUTO_REFRESH_MS);
      return () => clearInterval(timer);
    }, [loadFeed])
  );

  // Recarga automática al volver de segundo plano o al recibir notificación push
  useEffect(() => {
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void loadFeed(false, true);
      }
    });

    const pushSub = Notifications.addNotificationReceivedListener(() => {
      void loadFeed(false, true);
    });

    return () => {
      appStateSub.remove();
      pushSub.remove();
    };
  }, [loadFeed]);

  function getReferralUrl(): string {
    const base = `${mobileEnv.apiUrl}/descargar`;
    return worker?.dni ? `${base}?ref=${worker.dni}` : base;
  }

  async function handleContactRRHH() {
    const text =
      `Hola RR.HH. de Fundo Manuelita, soy ${worker?.fullName ?? "trabajador"} ` +
      `(DNI ${worker?.dni ?? ""}). Tengo una consulta sobre las convocatorias.`;
    const url = `https://wa.me/${RRHH_WHATSAPP.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("WhatsApp no disponible", `Escríbenos al +${RRHH_WHATSAPP}`);
    }
  }

  const confirmedList = convocatorias.filter((c) => c.isConfirmedByMe);
  const visibleConvocatorias = filterMode === "confirmed" ? confirmedList : convocatorias;

  async function handleShareWhatsApp(item: MobileConvocatoria) {
    const url = getReferralUrl();
    const startText = new Date(item.startDate).toLocaleDateString("es-PE", {
      day: "2-digit",
      month: "short",
    });
    const message =
      `¡Hola! Hay nueva convocatoria en Fundo Manuelita (Ica):\n` +
      `📌 *${item.title}*\n` +
      `🌱 Cultivo: ${item.crop} • ${item.modality}\n` +
      `📅 Inicio: ${startText} (${item.spotsRemaining} cupos libres)\n\n` +
      `Descarga la app y regístrate con tu DNI aquí:\n${url}`;

    const whatsappUrl = `whatsapp://send?text=${encodeURIComponent(message)}`;
    try {
      const canOpen = await Linking.canOpenURL(whatsappUrl);
      if (canOpen) {
        await Linking.openURL(whatsappUrl);
      } else {
        await Share.share({ message });
      }
    } catch {
      await Share.share({ message });
    }
  }

  async function handleConfirm(item: MobileConvocatoria) {
    setBusyId(item.id);
    try {
      const res = await apiFetch<ConfirmAttendanceResponse>(
        `/api/mobile/convocatorias/${item.id}/confirm`,
        { method: "POST" }
      );
      setConvocatorias((prev) =>
        prev.map((c) =>
          c.id === item.id
            ? {
                ...c,
                isConfirmedByMe: res.confirmed,
                confirmedCount: res.confirmedCount,
                spotsRemaining: res.spotsRemaining,
                status: res.status,
                isFull: res.status === "full" || res.confirmedCount >= res.maxCapacity,
              }
            : c
        )
      );
      void loadFeed(false, true);
      Alert.alert(
        "¡Asistencia confirmada!",
        `Tu cupo quedó registrado en "${item.title}". Revisa la fecha y punto de recojo.`
      );
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "No se pudo confirmar tu asistencia.";
      Alert.alert("Atención", msg);
      void loadFeed(false, true);
    } finally {
      setBusyId(null);
    }
  }

  function handleCancel(item: MobileConvocatoria) {
    Alert.alert(
      "Cancelar asistencia",
      `¿Seguro que deseas liberar tu cupo en "${item.title}"?`,
      [
        { text: "No, mantener", style: "cancel" },
        {
          text: "Sí, cancelar",
          style: "destructive",
          onPress: async () => {
            setBusyId(item.id);
            try {
              await apiFetch<ConfirmAttendanceResponse>(
                `/api/mobile/convocatorias/${item.id}/confirm`,
                { method: "DELETE" }
              );
              await loadFeed(false, true);
            } catch (err: unknown) {
              const msg = err instanceof ApiError ? err.message : "No se pudo cancelar.";
              Alert.alert("Error", msg);
              void loadFeed(false, true);
            } finally {
              setBusyId(null);
            }
          },
        },
      ]
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Image
            source={require("../../../assets/images/manuelita-logo-light.png")}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <Text style={styles.greeting} numberOfLines={1}>
            Hola, {worker?.fullName ?? "Trabajador"}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.dniText}>DNI {worker?.dni}</Text>
            {worker?.labor ? (
              <View style={styles.laborBadge}>
                <Text style={styles.laborBadgeText}>{worker.labor}</Text>
              </View>
            ) : null}
            {pushRegistered ? (
              <View style={styles.pushBadge}>
                <BellRing size={11} color="#1b5e20" />
                <Text style={styles.pushText}>Alertas</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Pressable onPress={logout} style={styles.logoutBtn} hitSlop={10}>
          <LogOut size={20} color="#475569" />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#2e7d32" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadFeed(true, false)}
              tintColor="#2e7d32"
              colors={["#2e7d32"]}
            />
          }
        >
          {flyers.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Flyers y comunicados</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 12 }}
              >
                {flyers.map((flyer) => (
                  <Pressable
                    key={flyer.id}
                    onPress={() => setPreviewImage({ url: flyer.imageUrl, title: flyer.title })}
                    style={styles.flyerChip}
                  >
                    <Image
                      source={{ uri: flyer.imageUrl }}
                      style={styles.flyerThumb}
                      contentFit="cover"
                      cachePolicy="disk"
                    />
                    <Text style={styles.flyerChipTitle} numberOfLines={2}>
                      {flyer.title}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Convocatorias</Text>
              <View style={styles.filterPills}>
                <Pressable
                  onPress={() => setFilterMode("all")}
                  style={[styles.filterPill, filterMode === "all" && styles.filterPillActive]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      filterMode === "all" && styles.filterPillTextActive,
                    ]}
                  >
                    Todas ({convocatorias.length})
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setFilterMode("confirmed")}
                  style={[
                    styles.filterPill,
                    filterMode === "confirmed" && styles.filterPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterPillText,
                      filterMode === "confirmed" && styles.filterPillTextActive,
                    ]}
                  >
                    Confirmadas ({confirmedList.length})
                  </Text>
                </Pressable>
              </View>
            </View>

            {visibleConvocatorias.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {filterMode === "confirmed"
                    ? "Aún no tienes convocatorias confirmadas. Revisa la pestaña Todas para elegir un cupo."
                    : "No hay convocatorias abiertas en este momento. Te avisaremos por notificación apenas se abra una nueva campaña."}
                </Text>
              </View>
            ) : (
              visibleConvocatorias.map((item) => {
                const pct = Math.min(
                  100,
                  Math.round((item.confirmedCount / Math.max(item.maxCapacity, 1)) * 100)
                );
                const isBusy = busyId === item.id;
                const hasWeeklyConflict =
                  !item.isConfirmedByMe && Boolean(item.conflictingConvocatoriaTitle);

                return (
                  <View key={item.id} style={styles.card}>
                    {item.flyerImageUrl ? (
                      <Pressable
                        onPress={() =>
                          setPreviewImage({ url: item.flyerImageUrl!, title: item.title })
                        }
                      >
                        <Image
                          source={{ uri: item.flyerImageUrl }}
                          style={styles.cardImage}
                          contentFit="cover"
                          cachePolicy="disk"
                        />
                      </Pressable>
                    ) : null}

                    <View style={styles.cardBody}>
                      <View style={styles.badgesRow}>
                        <View style={styles.cropBadge}>
                          <Text style={styles.cropBadgeText}>{item.crop}</Text>
                        </View>
                        <View style={styles.modalityBadge}>
                          <Text style={styles.modalityBadgeText}>{item.modality}</Text>
                        </View>
                        {item.isFull && !item.isConfirmedByMe ? (
                          <View style={styles.fullBadge}>
                            <Text style={styles.fullBadgeText}>LLENO</Text>
                          </View>
                        ) : null}
                      </View>

                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardDescription}>{item.description}</Text>

                      <View style={styles.infoList}>
                        <View style={styles.infoRow}>
                          <Calendar size={16} color="#475569" />
                          <Text style={styles.infoText}>
                            {new Date(item.startDate).toLocaleDateString("es-PE", {
                              day: "2-digit",
                              month: "short",
                            })}{" "}
                            al{" "}
                            {new Date(item.endDate).toLocaleDateString("es-PE", {
                              day: "2-digit",
                              month: "short",
                            })}{" "}
                            (Semana de 7 días)
                          </Text>
                        </View>
                        {item.meetingPoint ? (
                          <View style={styles.infoRow}>
                            <MapPin size={16} color="#475569" />
                            <Text style={styles.infoText}>{item.meetingPoint}</Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Aforo en vivo */}
                      <View style={styles.capacityBox}>
                        <View style={styles.capacityHeader}>
                          <View style={styles.infoRow}>
                            <Users size={15} color="#334155" />
                            <Text style={styles.capacityLabel}>
                              {item.confirmedCount} / {item.maxCapacity} confirmados
                            </Text>
                          </View>
                          <Text style={styles.spotsText}>
                            {item.spotsRemaining > 0
                              ? `${item.spotsRemaining} cupos libres`
                              : "Sin cupos"}
                          </Text>
                        </View>
                        <View style={styles.progressTrack}>
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: pct >= 100 ? "#d97706" : "#2e7d32",
                              },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Acciones según estado */}
                      {item.isConfirmedByMe ? (
                        <View style={styles.confirmedWrap}>
                          <View style={styles.confirmedBanner}>
                            <CheckCircle2 size={20} color="#1b5e20" />
                            <Text style={styles.confirmedText}>ASISTENCIA CONFIRMADA</Text>
                          </View>

                          <Pressable
                            onPress={() => setPassItem(item)}
                            style={({ pressed }) => [
                              styles.passBtn,
                              pressed && { opacity: 0.9 },
                            ]}
                          >
                            <Ticket size={18} color="#ffffff" />
                            <Text style={styles.passBtnText}>VER MI PASE DE INGRESO (QR)</Text>
                          </Pressable>

                          <View style={styles.secondaryActionsRow}>
                            <Pressable
                              onPress={() => handleShareWhatsApp(item)}
                              style={styles.smallShareBtn}
                            >
                              <Share2 size={15} color="#2e7d32" />
                              <Text style={styles.smallShareBtnText}>Invitar amigo</Text>
                            </Pressable>
                            <Pressable
                              onPress={() => handleCancel(item)}
                              disabled={isBusy}
                              style={styles.cancelBtn}
                            >
                              <Text style={styles.cancelBtnText}>
                                {isBusy ? "Procesando..." : "Cancelar cupo"}
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      ) : hasWeeklyConflict ? (
                        <View style={styles.conflictBox}>
                          <Text style={styles.conflictText}>
                            Ya confirmaste asistencia esta semana en{" "}
                            <Text style={{ fontWeight: "700" }}>
                              "{item.conflictingConvocatoriaTitle}"
                            </Text>
                            . ¡Comparte esta vacante con un amigo o familiar!
                          </Text>

                          <Pressable
                            onPress={() => handleShareWhatsApp(item)}
                            style={({ pressed }) => [
                              styles.whatsappBtn,
                              pressed && { opacity: 0.9 },
                            ]}
                          >
                            <MessageCircle size={19} color="#ffffff" />
                            <Text style={styles.whatsappBtnText}>COMPARTIR POR WHATSAPP</Text>
                          </Pressable>

                          <Pressable
                            onPress={() =>
                              setQrModal({ url: getReferralUrl(), title: item.title })
                            }
                            style={({ pressed }) => [styles.qrBtn, pressed && { opacity: 0.85 }]}
                          >
                            <QrCode size={18} color="#1b5e20" />
                            <Text style={styles.qrBtnText}>MOSTRAR CÓDIGO QR</Text>
                          </Pressable>
                        </View>
                      ) : item.isFull ? (
                        <View style={styles.disabledBtn}>
                          <Text style={styles.disabledBtnText}>AFORO COMPLETO</Text>
                        </View>
                      ) : (
                        <View style={{ gap: 8, marginTop: 6 }}>
                          <Pressable
                            onPress={() => handleConfirm(item)}
                            disabled={isBusy}
                            style={({ pressed }) => [
                              styles.confirmBtn,
                              isBusy && { opacity: 0.6 },
                              pressed && { opacity: 0.9 },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator color="#ffffff" />
                            ) : (
                              <Text style={styles.confirmBtnText}>CONFIRMAR ASISTENCIA</Text>
                            )}
                          </Pressable>

                          <Pressable
                            onPress={() => handleShareWhatsApp(item)}
                            style={styles.inlineShareLink}
                          >
                            <Share2 size={15} color="#475569" />
                            <Text style={styles.inlineShareLinkText}>
                              Compartir convocatoria por WhatsApp
                            </Text>
                          </Pressable>
                        </View>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* Soporte directo RR.HH. */}
          <Pressable
            onPress={() => void handleContactRRHH()}
            style={({ pressed }) => [styles.helpCard, pressed && { opacity: 0.85 }]}
          >
            <MessageCircle size={20} color="#16a34a" />
            <View style={{ flex: 1 }}>
              <Text style={styles.helpTitle}>¿Dudas sobre horarios o movilidad?</Text>
              <Text style={styles.helpSubtitle}>Escribir a Recursos Humanos por WhatsApp</Text>
            </View>
          </Pressable>
        </ScrollView>
      )}

      {/* Modal visor de flyer */}
      <Modal
        visible={Boolean(previewImage)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {previewImage?.title}
            </Text>
            <Pressable onPress={() => setPreviewImage(null)} style={styles.modalClose}>
              <X size={24} color="#0f172a" />
            </Pressable>
          </View>
          {previewImage ? (
            <Image
              source={{ uri: previewImage.url }}
              style={styles.modalImage}
              contentFit="contain"
              cachePolicy="disk"
            />
          ) : null}
        </View>
      </Modal>

      {/* Modal Código QR para invitar compañeros */}
      <Modal
        visible={Boolean(qrModal)}
        transparent
        animationType="fade"
        onRequestClose={() => setQrModal(null)}
      >
        <View style={styles.qrOverlay}>
          <View style={styles.qrCard}>
            <View style={styles.qrCardHeader}>
              <Text style={styles.qrCardTitle}>Invita a un compañero</Text>
              <Pressable onPress={() => setQrModal(null)} hitSlop={10}>
                <X size={22} color="#334155" />
              </Pressable>
            </View>
            <Text style={styles.qrCardSubtitle} numberOfLines={2}>
              {qrModal?.title}
            </Text>
            <View style={styles.qrCodeBox}>
              {qrModal ? <QRCode value={qrModal.url} size={220} color="#0f172a" /> : null}
            </View>
            <Text style={styles.qrHint}>
              Pídele que escanee este código con la cámara de su celular para descargar la app y
              registrarse con su DNI.
            </Text>
            <Pressable onPress={() => setQrModal(null)} style={styles.qrCloseBtn}>
              <Text style={styles.qrCloseBtnText}>CERRAR</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Modal Pase Digital de Ingreso (Ticket QR) */}
      <Modal
        visible={Boolean(passItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setPassItem(null)}
      >
        <View style={styles.qrOverlay}>
          <View style={styles.ticketCard}>
            <View style={styles.ticketTopStrip}>
              <Image
                source={require("../../../assets/images/manuelita-logo-light.png")}
                style={styles.ticketLogo}
                contentFit="contain"
              />
              <Pressable onPress={() => setPassItem(null)} hitSlop={10}>
                <X size={22} color="#334155" />
              </Pressable>
            </View>

            <View style={styles.ticketVerifiedPill}>
              <CheckCircle2 size={16} color="#1b5e20" />
              <Text style={styles.ticketVerifiedText}>CUPO CONFIRMADO</Text>
            </View>

            <View style={styles.ticketWorkerBox}>
              <Text style={styles.ticketWorkerName}>{worker?.fullName}</Text>
              <Text style={styles.ticketWorkerDni}>DNI {worker?.dni}</Text>
              {worker?.labor ? (
                <Text style={styles.ticketWorkerLabor}>Labor: {worker.labor}</Text>
              ) : null}
            </View>

            <View style={styles.ticketDashedDivider} />

            {passItem ? (
              <>
                <Text style={styles.ticketConvTitle} numberOfLines={2}>
                  {passItem.title}
                </Text>
                <Text style={styles.ticketConvMeta}>
                  {passItem.crop} • {passItem.modality}
                </Text>
                <Text style={styles.ticketConvMeta}>
                  {new Date(passItem.startDate).toLocaleDateString("es-PE", {
                    day: "2-digit",
                    month: "short",
                  })}{" "}
                  al{" "}
                  {new Date(passItem.endDate).toLocaleDateString("es-PE", {
                    day: "2-digit",
                    month: "short",
                  })}
                  {passItem.meetingPoint ? ` • ${passItem.meetingPoint}` : ""}
                </Text>

                <View style={styles.qrCodeBox}>
                  <QRCode
                    value={`MANUELITA|${passItem.id}|${worker?.dni ?? ""}`}
                    size={195}
                    color="#0f172a"
                  />
                </View>

                <Text style={styles.ticketCodeText}>
                  Código: {passItem.id.slice(0, 8).toUpperCase()}-{worker?.dni?.slice(-4)}
                </Text>
              </>
            ) : null}

            <Text style={styles.ticketFooterHint}>
              Presenta este pase digital al abordar la movilidad o al ingresar al fundo.
            </Text>

            <Pressable onPress={() => setPassItem(null)} style={styles.qrCloseBtn}>
              <Text style={styles.qrCloseBtnText}>LISTO</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    gap: 12,
  },
  headerLogo: { width: 118, height: 28, marginBottom: 4 },
  greeting: { color: "#0f172a", fontSize: 17, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8, marginTop: 3 },
  dniText: { color: "#475569", fontSize: 13, fontFamily: "monospace", fontWeight: "600" },
  laborBadge: {
    backgroundColor: "#f1f5f9",
    borderRadius: 99,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  laborBadgeText: { color: "#334155", fontSize: 11, fontWeight: "600" },
  pushBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#e8f5e9",
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pushText: { color: "#1b5e20", fontSize: 11, fontWeight: "700" },
  logoutBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scrollContent: { padding: 16, gap: 22, paddingBottom: 38 },
  section: { gap: 12 },
  sectionTitle: { color: "#0f172a", fontSize: 17, fontWeight: "700" },
  flyerChip: {
    width: 162,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  flyerThumb: { width: "100%", height: 108, backgroundColor: "#e2e8f0" },
  flyerChipTitle: { color: "#0f172a", fontSize: 13, fontWeight: "600", padding: 9 },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
    padding: 26,
    backgroundColor: "#ffffff",
  },
  emptyText: { color: "#475569", fontSize: 15, textAlign: "center", lineHeight: 22 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
    overflow: "hidden",
    shadowColor: "#0f172a",
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cardImage: { width: "100%", height: 195, backgroundColor: "#e2e8f0" },
  cardBody: { padding: 18, gap: 11 },
  badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cropBadge: {
    backgroundColor: "#e8f5e9",
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  cropBadgeText: { color: "#1b5e20", fontSize: 12, fontWeight: "700" },
  modalityBadge: {
    backgroundColor: "#f1f5f9",
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  modalityBadgeText: { color: "#334155", fontSize: 12, fontWeight: "600" },
  fullBadge: {
    backgroundColor: "#fef3c7",
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  fullBadgeText: { color: "#92400e", fontSize: 12, fontWeight: "700" },
  cardTitle: { color: "#0f172a", fontSize: 20, fontWeight: "700", lineHeight: 25 },
  cardDescription: { color: "#334155", fontSize: 15, lineHeight: 22 },
  infoList: { gap: 6, marginTop: 2 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  infoText: { color: "#334155", fontSize: 14, fontWeight: "500" },
  capacityBox: { gap: 7, paddingTop: 6 },
  capacityHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  capacityLabel: { color: "#0f172a", fontSize: 14, fontWeight: "700" },
  spotsText: { color: "#475569", fontSize: 13, fontFamily: "monospace", fontWeight: "600" },
  progressTrack: {
    height: 9,
    borderRadius: 99,
    backgroundColor: "#e2e8f0",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 99 },
  confirmBtn: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#2e7d32",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { color: "#ffffff", fontSize: 15, fontWeight: "800", letterSpacing: 0.4 },
  inlineShareLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  inlineShareLinkText: { color: "#475569", fontSize: 13, fontWeight: "600" },
  disabledBtn: {
    marginTop: 8,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#e2e8f0",
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBtnText: { color: "#64748b", fontSize: 15, fontWeight: "700" },
  confirmedWrap: { marginTop: 8, gap: 10 },
  confirmedBanner: {
    height: 50,
    borderRadius: 14,
    backgroundColor: "#e8f5e9",
    borderWidth: 1.5,
    borderColor: "#86efac",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmedText: { color: "#1b5e20", fontSize: 14, fontWeight: "800" },
  secondaryActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  smallShareBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 6 },
  smallShareBtnText: { color: "#2e7d32", fontSize: 14, fontWeight: "700" },
  cancelBtn: { paddingVertical: 6 },
  cancelBtnText: { color: "#64748b", fontSize: 13, textDecorationLine: "underline" },
  conflictBox: {
    marginTop: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#fcd34d",
    backgroundColor: "#fffbeb",
    padding: 14,
    gap: 10,
  },
  conflictText: { color: "#78350f", fontSize: 14, lineHeight: 20 },
  whatsappBtn: {
    height: 50,
    borderRadius: 12,
    backgroundColor: "#16a34a",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  whatsappBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "800" },
  qrBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#2e7d32",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  qrBtnText: { color: "#1b5e20", fontSize: 14, fontWeight: "800" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "#ffffff",
    justifyContent: "center",
    padding: 16,
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "absolute",
    top: 48,
    left: 16,
    right: 16,
    zIndex: 10,
    gap: 12,
  },
  modalTitle: { color: "#0f172a", fontSize: 17, fontWeight: "700", flex: 1 },
  modalClose: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  modalImage: { width: "100%", height: "75%" },
  qrOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  qrCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 22,
    backgroundColor: "#ffffff",
    padding: 22,
    alignItems: "center",
    gap: 14,
  },
  qrCardHeader: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qrCardTitle: { fontSize: 19, fontWeight: "700", color: "#0f172a" },
  qrCardSubtitle: { fontSize: 14, color: "#475569", textAlign: "center" },
  qrCodeBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    backgroundColor: "#ffffff",
  },
  qrHint: { fontSize: 14, color: "#475569", textAlign: "center", lineHeight: 20 },
  qrCloseBtn: {
    width: "100%",
    height: 48,
    borderRadius: 12,
    backgroundColor: "#2e7d32",
    alignItems: "center",
    justifyContent: "center",
  },
  qrCloseBtnText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
  },
  filterPills: {
    flexDirection: "row",
    backgroundColor: "#ffffff",
    borderRadius: 99,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    padding: 3,
    gap: 2,
  },
  filterPill: {
    borderRadius: 99,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  filterPillActive: {
    backgroundColor: "#2e7d32",
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#475569",
  },
  filterPillTextActive: {
    color: "#ffffff",
    fontWeight: "700",
  },
  passBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: "#1b5e20",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  passBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "800", letterSpacing: 0.3 },
  helpCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#bbf7d0",
    backgroundColor: "#f0fdf4",
    padding: 14,
  },
  helpTitle: { fontSize: 14, fontWeight: "700", color: "#14532d" },
  helpSubtitle: { fontSize: 13, color: "#166534", marginTop: 1 },
  ticketCard: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 24,
    backgroundColor: "#ffffff",
    padding: 20,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  ticketTopStrip: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 6,
  },
  ticketLogo: { width: 122, height: 29 },
  ticketVerifiedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 99,
    backgroundColor: "#e8f5e9",
    borderWidth: 1,
    borderColor: "#86efac",
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  ticketVerifiedText: { fontSize: 12, fontWeight: "800", color: "#1b5e20", letterSpacing: 0.5 },
  ticketWorkerBox: { alignItems: "center", gap: 2, paddingVertical: 4 },
  ticketWorkerName: { fontSize: 18, fontWeight: "800", color: "#0f172a", textAlign: "center" },
  ticketWorkerDni: {
    fontSize: 20,
    fontWeight: "800",
    color: "#2e7d32",
    fontFamily: "monospace",
    letterSpacing: 1,
  },
  ticketWorkerLabor: { fontSize: 13, color: "#475569", fontWeight: "600" },
  ticketDashedDivider: {
    width: "100%",
    borderBottomWidth: 1.5,
    borderColor: "#cbd5e1",
    borderStyle: "dashed",
    marginVertical: 2,
  },
  ticketConvTitle: { fontSize: 16, fontWeight: "700", color: "#0f172a", textAlign: "center" },
  ticketConvMeta: { fontSize: 12.5, color: "#475569", textAlign: "center" },
  ticketCodeText: { fontSize: 12, fontFamily: "monospace", fontWeight: "700", color: "#64748b" },
  ticketFooterHint: { fontSize: 12.5, color: "#475569", textAlign: "center", lineHeight: 18 },
});
