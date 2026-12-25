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
import { X } from "lucide-react-native";
import { ApiError, apiFetch } from "@/lib/api";
import type { MobileFeedResponse, MobileFlyer } from "@/types/mobile-api";

export default function FlyersScreen() {
  const [flyers, setFlyers] = useState<MobileFlyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [preview, setPreview] = useState<MobileFlyer | null>(null);

  const loadFlyers = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      const data = await apiFetch<MobileFeedResponse>("/api/mobile/feed");
      setFlyers(data.flyers);
    } catch (err: unknown) {
      const msg = err instanceof ApiError ? err.message : "No se pudieron cargar los flyers.";
      Alert.alert("Error", msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFlyers(false);
  }, [loadFlyers]);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Flyers y Comunicados</Text>
        <Text style={styles.headerSubtitle}>Toca cualquier afiche para verlo en pantalla completa</Text>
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
              onRefresh={() => loadFlyers(true)}
              tintColor="#22c55e"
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
              <Pressable
                key={flyer.id}
                onPress={() => setPreview(flyer)}
                style={styles.card}
              >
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
              <X size={22} color="#fafafa" />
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
  container: { flex: 1, backgroundColor: "#09090b" },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
    backgroundColor: "#111113",
  },
  headerTitle: { color: "#fafafa", fontSize: 18, fontWeight: "700" },
  headerSubtitle: { color: "#a1a1aa", fontSize: 12, marginTop: 2 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  scrollContent: { padding: 16, gap: 16, paddingBottom: 36 },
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
  image: { width: "100%", height: 220, backgroundColor: "#27272a" },
  cardBody: { padding: 14, gap: 6 },
  title: { color: "#fafafa", fontSize: 16, fontWeight: "700" },
  description: { color: "#d4d4d8", fontSize: 13, lineHeight: 19 },
  footer: {
    marginTop: 6,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  dateText: { color: "#71717a", fontSize: 11, fontFamily: "monospace" },
  linkBadge: {
    maxWidth: "65%",
    backgroundColor: "#14532d66",
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  linkBadgeText: { color: "#4ade80", fontSize: 11, fontWeight: "600" },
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
