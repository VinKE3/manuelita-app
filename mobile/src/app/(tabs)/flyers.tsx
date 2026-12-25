import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import * as Notifications from "expo-notifications";
import { X } from "lucide-react-native";
import { ApiError, apiFetch } from "@/lib/api";
import type { MobileFeedResponse, MobileFlyer } from "@/types/mobile-api";

const AUTO_REFRESH_MS = 15000;

export default function FlyersScreen() {
  const [flyers, setFlyers] = useState<MobileFlyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [preview, setPreview] = useState<MobileFlyer | null>(null);

  const loadFlyers = useCallback(async (isRefresh = false, silent = false) => {
    try {
      if (isRefresh && !silent) setRefreshing(true);
      const data = await apiFetch<MobileFeedResponse>("/api/mobile/feed");
      setFlyers(data.flyers);
    } catch (err: unknown) {
      if (!silent) {
        const msg = err instanceof ApiError ? err.message : "No se pudieron cargar los flyers.";
        Alert.alert("Error", msg);
      }
    } finally {
      setLoading(false);
      if (!silent) setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadFlyers(false, true);
      const timer = setInterval(() => {
        void loadFlyers(false, true);
      }, AUTO_REFRESH_MS);
      return () => clearInterval(timer);
    }, [loadFlyers])
  );

  useEffect(() => {
    const appStateSub = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") {
        void loadFlyers(false, true);
      }
    });
    const pushSub = Notifications.addNotificationReceivedListener(() => {
      void loadFlyers(false, true);
    });
    return () => {
      appStateSub.remove();
      pushSub.remove();
    };
  }, [loadFlyers]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Flyers y Comunicados</Text>
        <Text style={styles.headerSubtitle}>
          Toca cualquier afiche para verlo en pantalla completa
        </Text>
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
              onRefresh={() => loadFlyers(true, false)}
              tintColor="#2e7d32"
              colors={["#2e7d32"]}
            />
          }
        >
          {flyers.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>
                No hay flyers publicados por Recursos Humanos en este momento.
              </Text>
            </View>
          ) : (
            flyers.map((flyer) => (
              <Pressable key={flyer.id} onPress={() => setPreview(flyer)} style={styles.card}>
                <Image
                  source={{ uri: flyer.imageUrl }}
                  style={styles.image}
                  contentFit="cover"
                  cachePolicy="disk"
                />
                <View style={styles.cardBody}>
                  <Text style={styles.title}>{flyer.title}</Text>
                  {flyer.description ? (
                    <Text style={styles.description}>{flyer.description}</Text>
                  ) : null}
                  <View style={styles.footer}>
                    <Text style={styles.dateText}>
                      {new Date(flyer.createdAt).toLocaleDateString("es-PE", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </Text>
                    {flyer.convocatoriaTitle ? (
                      <View style={styles.linkBadge}>
                        <Text style={styles.linkBadgeText} numberOfLines={1}>
                          {flyer.convocatoriaTitle}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            ))
          )}
        </ScrollView>
      )}

      <Modal
        visible={Boolean(preview)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreview(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              {preview?.title}
            </Text>
            <Pressable onPress={() => setPreview(null)} style={styles.modalClose}>
              <X size={24} color="#0f172a" />
            </Pressable>
          </View>
          {preview ? (
            <Image
              source={{ uri: preview.imageUrl }}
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
  container: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    backgroundColor: "#ffffff",
  },
  headerTitle: { color: "#0f172a", fontSize: 20, fontWeight: "700" },
  headerSubtitle: { color: "#475569", fontSize: 14, marginTop: 3 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scrollContent: { padding: 16, gap: 16, paddingBottom: 38 },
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
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  image: { width: "100%", height: 230, backgroundColor: "#e2e8f0" },
  cardBody: { padding: 16, gap: 8 },
  title: { color: "#0f172a", fontSize: 18, fontWeight: "700" },
  description: { color: "#334155", fontSize: 15, lineHeight: 21 },
  footer: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  dateText: { color: "#64748b", fontSize: 13, fontFamily: "monospace" },
  linkBadge: {
    maxWidth: "65%",
    backgroundColor: "#e8f5e9",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  linkBadgeText: { color: "#1b5e20", fontSize: 12, fontWeight: "700" },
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
});
