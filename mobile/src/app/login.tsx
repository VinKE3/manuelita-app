import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { ArrowLeft, IdCard, UserPlus } from "lucide-react-native";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";
import { WORKER_LABORS, type WorkerLabor } from "@/types/mobile-api";

export default function LoginScreen() {
  const { loginWithDni, registerWorker } = useAuth();
  const [step, setStep] = useState<"dni" | "register">("dni");
  const [dni, setDni] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [referredByDni, setReferredByDni] = useState("");
  const [labor, setLabor] = useState<WorkerLabor>("Cosecha");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleCheckDni() {
    const clean = dni.replace(/\D/g, "");
    if (clean.length !== 8) {
      setError("Ingresa un DNI válido de 8 dígitos.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const result = await loginWithDni(clean);
      if (result.status === "needs_registration") {
        setStep("register");
      }
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("No se pudo conectar con el servidor. Verifica tu conexión a internet.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister() {
    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/\D/g, "");
    const cleanRef = referredByDni.replace(/\D/g, "");

    if (cleanName.length < 3) {
      setError("Ingresa tu nombre y apellido completo.");
      return;
    }
    if (cleanPhone.length < 7 || cleanPhone.length > 15) {
      setError("Ingresa un número de teléfono o WhatsApp válido.");
      return;
    }
    if (cleanRef.length > 0 && cleanRef.length !== 8) {
      setError("Si ingresas el DNI de quien te invitó, debe tener 8 dígitos.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await registerWorker({
        dni,
        fullName: cleanName,
        phone: cleanPhone,
        labor,
        referredByDni: cleanRef || undefined,
      });
    } catch (err: unknown) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("No se pudo completar tu registro. Intenta nuevamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollInner}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBlock}>
            <Image
              source={require("../../assets/images/manuelita-logo-light.png")}
              style={styles.brandLogo}
              contentFit="contain"
            />
            <Text style={styles.brandSubtitle}>
              Convocatorias de cosecha, poda, raleo y comunicados • Ica
            </Text>
          </View>

          {step === "dni" ? (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <IdCard size={22} color="#2e7d32" />
                <Text style={styles.cardTitle}>Ingresa con tu DNI</Text>
              </View>
              <Text style={styles.cardHint}>
                Escribe tu número de DNI de 8 dígitos. Si es tu primera vez, te registraremos en
                segundos.
              </Text>

              <TextInput
                value={dni}
                onChangeText={(text) => {
                  setDni(text.replace(/\D/g, "").slice(0, 8));
                  if (error) setError(null);
                }}
                placeholder="Ej. 71234567"
                placeholderTextColor="#94a3b8"
                keyboardType="number-pad"
                maxLength={8}
                style={styles.dniInput}
                editable={!submitting}
                returnKeyType="done"
                onSubmitEditing={handleCheckDni}
              />

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleCheckDni}
                disabled={submitting || dni.length !== 8}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (submitting || dni.length !== 8) && styles.buttonDisabled,
                  pressed && { opacity: 0.9 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryButtonText}>CONTINUAR</Text>
                )}
              </Pressable>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <UserPlus size={22} color="#2e7d32" />
                <Text style={styles.cardTitle}>Registro de nuevo trabajador</Text>
              </View>
              <Text style={styles.cardHint}>
                El DNI <Text style={styles.boldText}>{dni}</Text> aún no está registrado. Completa
                tus datos para postular a las convocatorias.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Nombre y apellido completo</Text>
                <TextInput
                  value={fullName}
                  onChangeText={(text) => {
                    setFullName(text);
                    if (error) setError(null);
                  }}
                  placeholder="Ej. Juan Pérez Quispe"
                  placeholderTextColor="#94a3b8"
                  autoCapitalize="words"
                  style={styles.textInput}
                  editable={!submitting}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Teléfono / WhatsApp</Text>
                <TextInput
                  value={phone}
                  onChangeText={(text) => {
                    setPhone(text.replace(/\D/g, "").slice(0, 15));
                    if (error) setError(null);
                  }}
                  placeholder="Ej. 956123456"
                  placeholderTextColor="#94a3b8"
                  keyboardType="phone-pad"
                  maxLength={15}
                  style={styles.textInput}
                  editable={!submitting}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Selecciona tu labor principal</Text>
                <View style={styles.laborGrid}>
                  {WORKER_LABORS.map((option) => {
                    const selected = labor === option;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setLabor(option)}
                        disabled={submitting}
                        style={[styles.laborChip, selected && styles.laborChipSelected]}
                      >
                        <Text
                          style={[
                            styles.laborChipText,
                            selected && styles.laborChipTextSelected,
                          ]}
                        >
                          {option}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>¿Te invitó un compañero? Su DNI (opcional)</Text>
                <TextInput
                  value={referredByDni}
                  onChangeText={(text) => {
                    setReferredByDni(text.replace(/\D/g, "").slice(0, 8));
                    if (error) setError(null);
                  }}
                  placeholder="Ej. 71234567"
                  placeholderTextColor="#94a3b8"
                  keyboardType="number-pad"
                  maxLength={8}
                  style={styles.textInput}
                  editable={!submitting}
                />
              </View>

              {error ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <Pressable
                onPress={handleRegister}
                disabled={submitting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  submitting && styles.buttonDisabled,
                  pressed && { opacity: 0.9 },
                ]}
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <Text style={styles.primaryButtonText}>REGISTRARME E INGRESAR</Text>
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  setStep("dni");
                  setError(null);
                }}
                disabled={submitting}
                style={styles.backLink}
              >
                <ArrowLeft size={16} color="#475569" />
                <Text style={styles.backLinkText}>Cambiar número de DNI</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.footerText}>
            Fundo Manuelita — Ica, Perú • Convocatorias laborales
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  scrollInner: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 28,
    gap: 24,
  },
  brandBlock: {
    alignItems: "center",
    gap: 10,
  },
  brandLogo: {
    width: 230,
    height: 54,
  },
  brandSubtitle: {
    fontSize: 15,
    color: "#475569",
    textAlign: "center",
    lineHeight: 21,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 22,
    gap: 16,
    shadowColor: "#0f172a",
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cardTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#0f172a",
  },
  cardHint: {
    fontSize: 15,
    color: "#475569",
    lineHeight: 22,
  },
  boldText: {
    fontWeight: "700",
    color: "#0f172a",
    fontFamily: "monospace",
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
  },
  dniInput: {
    height: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 16,
    fontSize: 24,
    fontWeight: "700",
    color: "#0f172a",
    letterSpacing: 5,
    textAlign: "center",
  },
  textInput: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    backgroundColor: "#f8fafc",
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#0f172a",
  },
  laborGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  laborChip: {
    width: "48%",
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  laborChipSelected: {
    borderColor: "#2e7d32",
    backgroundColor: "#e8f5e9",
  },
  laborChipText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
  },
  laborChipTextSelected: {
    color: "#1b5e20",
    fontWeight: "700",
  },
  errorBox: {
    borderRadius: 12,
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    padding: 12,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 14,
    textAlign: "center",
    fontWeight: "500",
  },
  primaryButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: "#2e7d32",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  backLinkText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  footerText: {
    color: "#64748b",
    fontSize: 13,
    textAlign: "center",
  },
});
