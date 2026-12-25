import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import {
  BellRing,
  Calendar,
  CheckCircle2,
  LogOut,
  MapPin,
  Users,
  X,
} from "lucide-react-native";
import { useAuth } from "@/context/auth-context";
import { ApiError, apiFetch } from "@/lib/api";
import type {
  ConfirmAttendanceResponse,
  MobileConvocatoria,
  MobileFeedResponse,
  MobileFlyer,
} from "@/types/mobile-api";

export default function ConvocatoriasScreen() {
  const { worker, pushRegistered, logout } = useAuth();
  const [flyers, setFlyers] = useState<MobileFlyer[]>([]);
  const [convocatorias, setConvocatorias] = useState<MobileConvocatoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{ url: string; title: string } | null>(null);

  const loadFeed = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      const data = await apiFetch<MobileFeedResponse>("/api/mobile/feed");
      setFlyers(data.flyers);
      setConvocatorias(data.convocatorias);
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "No se pudieron cargar las convocatorias.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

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
      Alert.alert(
        "¡Asistencia confirmada!",
        `Tu cupo quedó registrado en "${item.title}". Revisa el punto de recojo.`
      );
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "No se pudo confirmar tu asistencia.";
      Alert.alert("Atención", msg);
      void loadFeed(true);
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
              const res = await apiFetch<ConfirmAttendanceResponse>(
                `/api/mobile/convocatorias/${item.id}/confirm`,
                { method: "DELETE" }
              );
              setConvocatorias((prev) =>
                prev.map((c) =>
                  c.id === item.id
                    ? {
                        ...c,
                        isConfirmedByMe: false,
                        confirmedCount: res.confirmedCount,
                        spotsRemaining: res.spotsRemaining,
                        status: res.status,
                        isFull: res.status === "full" || res.confirmedCount >= res.maxCapacity,
                      }
                    : c
                )
              );
            } catch (err: unknown) {
              const msg = err instanceof ApiError ? err.message : "No se pudo cancelar.";
              Alert.alert("Error", msg);
              void loadFeed(true);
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
            source={require("../../../assets/images/manuelita-logo-dark.png")}
            style={styles.headerLogo}
            contentFit="contain"
          />
          <Text style={styles.greeting} numberOfLines={1}>
            Hola, {worker?.fullName ?? "Trabajador"}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.dniText}>DNI {worker?.dni}</Text>
            {pushRegistered ? (
              <View style={styles.pushBadge}>
                <BellRing size={11} color="#22c55e" />
                <Text style={styles.pushText}>Alertas activas</Text>
              </View>
            ) : null}
          </View>
        </View>

        <Pressable onPress={logout} style={styles.logoutBtn} hitSlop={10}>
          <LogOut size={18} color="#a1a1aa" />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#22c55e" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadFeed(true)}
              tintColor="#22c55e"
            />
          }
        >
          {flyers.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Flyers destacados</Text>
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
                    <Text style={styles.flyerChipTitle} numberOfLines={1}>
                      {flyer.title}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Próximas convocatorias ({convocatorias.length})
            </Text>

            {convocatorias.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  No hay convocatorias abiertas en este momento. Te avisaremos por notificación
                  apenas se abra una nueva campaña.
                </Text>
              </View>
            ) : (
              convocatorias.map((item) => {
                const pct = Math.min(
                  100,
                  Math.round((item.confirmedCount / Math.max(item.maxCapacity, 1)) * 100)
                );
                const isBusy = busyId === item.id;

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
                          <Calendar size={14} color="#a1a1aa" />
                          <Text style={styles.infoText}>
                            {new Date(item.startDate).toLocaleString("es-PE", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </Text>
                        </View>
                        {item.meetingPoint ? (
                          <View style={styles.infoRow}>
                            <MapPin size={14} color="#a1a1aa" />
                            <Text style={styles.infoText}>{item.meetingPoint}</Text>
                          </View>
                        ) : null}
                      </View>

                      {/* Aforo en vivo */}
                      <View style={styles.capacityBox}>
                        <View style={styles.capacityHeader}>
                          <View style={styles.infoRow}>
                            <Users size={13} color="#a1a1aa" />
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
                                backgroundColor: pct >= 100 ? "#f59e0b" : "#22c55e",
                              },
                            ]}
                          />
                        </View>
                      </View>

                      {/* Botón interactivo */}
                      {item.isConfirmedByMe ? (
                        <View style={styles.confirmedWrap}>
                          <View style={styles.confirmedBanner}>
                            <CheckCircle2 size={18} color="#22c55e" />
                            <Text style={styles.confirmedText}>ASISTENCIA CONFIRMADA</Text>
                          </View>
                          <Pressable
                            onPress={() => handleCancel(item)}
                            disabled={isBusy}
                            style={styles.cancelBtn}
                          >
                            <Text style={styles.cancelBtnText}>
                              {isBusy ? "Procesando..." : "Cancelar mi asistencia"}
                            </Text>
                          </Pressable>
                        </View>
                      ) : item.isFull ? (
                        <View style={styles.disabledBtn}>
                          <Text style={styles.disabledBtnText}>AFORO COMPLETO</Text>
                        </View>
                      ) : (
                        <Pressable
                          onPress={() => handleConfirm(item)}
                          disabled={isBusy}
                          style={({ pressed }) => [
                            styles.confirmBtn,
                            isBusy && { opacity: 0.6 },
                            pressed && { opacity: 0.88 },
                          ]}
                        >
                          {isBusy ? (
                            <ActivityIndicator color="#052e16" />
                          ) : (
                            <Text style={styles.confirmBtnText}>CONFIRMAR ASISTENCIA</Text>
                          )}
                        </Pressable>
                      )}
                    </View>
                  </View>
                );
              })
            )}
          </View>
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
              <X size={22} color="#fafafa" />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#09090b" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
    backgroundColor: "#111113",
    gap: 12,
  },
  headerLogo: { width: 112, height: 26, marginBottom: 4 },
  greeting: { color: "#fafafa", fontSize: 16, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 2 },
  dniText: { color: "#a1a1aa", fontSize: 12, fontFamily: "monospace" },
  pushBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#14532d44",
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  pushText: { color: "#4ade80", fontSize: 10, fontWeight: "600" },
  logoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scrollContent: { padding: 16, gap: 22, paddingBottom: 36 },
  section: { gap: 12 },
  sectionTitle: { color: "#fafafa", fontSize: 15, fontWeight: "700" },
  flyerChip: {
    width: 150,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#27272a",
    backgroundColor: "#18181b",
    overflow: "hidden",
  },
  flyerThumb: { width: "100%", height: 100 },
  flyerChipTitle: { color: "#e4e4e7", fontSize: 12, fontWeight: "600", padding: 8 },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#27272a",
    borderStyle: "dashed",
    padding: 24,
    backgroundColor: "#18181b",
  },
  emptyText: { color: "#a1a1aa", fontSize: 13, textAlign: "center", lineHeight: 20 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#27272a",
    backgroundColor: "#18181b",
    overflow: "hidden",
  },
  cardImage: { width: "100%", height: 185, backgroundColor: "#27272a" },
  cardBody: { padding: 16, gap: 10 },
  badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cropBadge: {
    backgroundColor: "#14532d66",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  cropBadgeText: { color: "#4ade80", fontSize: 11, fontWeight: "700" },
  modalityBadge: {
    backgroundColor: "#27272a",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  modalityBadgeText: { color: "#e4e4e7", fontSize: 11, fontWeight: "600" },
  fullBadge: {
    backgroundColor: "#78350f66",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  fullBadgeText: { color: "#fbbf24", fontSize: 11, fontWeight: "700" },
  cardTitle: { color: "#fafafa", fontSize: 18, fontWeight: "700", lineHeight: 23 },
  cardDescription: { color: "#d4d4d8", fontSize: 13, lineHeight: 19 },
  infoList: { gap: 5, marginTop: 2 },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  infoText: { color: "#a1a1aa", fontSize: 12 },
  capacityBox: { gap: 6, paddingTop: 4 },
  capacityHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  capacityLabel: { color: "#d4d4d8", fontSize: 12, fontWeight: "600" },
  spotsText: { color: "#a1a1aa", fontSize: 11, fontFamily: "monospace" },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: "#27272a",
    overflow: "hidden",
  },
  progressFill: { height: "100%", borderRadius: 99 },
  confirmBtn: {
    marginTop: 8,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#22c55e",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: { color: "#052e16", fontSize: 14, fontWeight: "800", letterSpacing: 0.4 },
  disabledBtn: {
    marginTop: 8,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  disabledBtnText: { color: "#a1a1aa", fontSize: 14, fontWeight: "700" },
  confirmedWrap: { marginTop: 8, gap: 8 },
  confirmedBanner: {
    height: 46,
    borderRadius: 12,
    backgroundColor: "#14532d55",
    borderWidth: 1,
    borderColor: "#22c55e66",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  confirmedText: { color: "#4ade80", fontSize: 13, fontWeight: "800" },
  cancelBtn: { alignItems: "center", paddingVertical: 6 },
  cancelBtnText: { color: "#a1a1aa", fontSize: 12, textDecorationLine: "underline" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.95)",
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
  modalTitle: { color: "#fafafa", fontSize: 16, fontWeight: "700", flex: 1 },
  modalClose: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#27272a",
    alignItems: "center",
    justifyContent: "center",
  },
  modalImage: { width: "100%", height: "75%" },
});
