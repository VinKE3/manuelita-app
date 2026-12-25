import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "expo-image";
import { IdCard } from "lucide-react-native";
import { useAuth } from "@/context/auth-context";
import { ApiError } from "@/lib/api";

export default function LoginScreen() {
  const { loginWithDni } = useAuth();
  const [dni, setDni] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin() {
    const clean = dni.replace(/\D/g, "");
    if (clean.length !== 8) {
      setError("Ingresa un DNI válido de 8 dígitos.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await loginWithDni(clean);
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

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.inner}
      >
        <View style={styles.brandBlock}>
          <Image
            source={require("../../assets/images/manuelita-logo-dark.png")}
            style={styles.brandLogo}
            contentFit="contain"
          />
          <Text style={styles.brandSubtitle}>
            Convocatorias de cosecha, destajo y comunicados • Ica
          </Text>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <IdCard size={20} color="#a1a1aa" />
            <Text style={styles.cardTitle}>Ingresa con tu DNI</Text>
          </View>
          <Text style={styles.cardHint}>
            Solo necesitas tu número de DNI registrado por Recursos Humanos.
          </Text>

          <TextInput
            value={dni}
            onChangeText={(text) => {
              setDni(text.replace(/\D/g, "").slice(0, 8));
              if (error) setError(null);
            }}
            placeholder="Ej. 71234567"
            placeholderTextColor="#71717a"
            keyboardType="number-pad"
            maxLength={8}
            style={styles.input}
            editable={!submitting}
            returnKeyType="done"
            onSubmitEditing={handleLogin}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            onPress={handleLogin}
            disabled={submitting || dni.length !== 8}
            style={({ pressed }) => [
              styles.button,
              (submitting || dni.length !== 8) && styles.buttonDisabled,
              pressed && { opacity: 0.9 },
            ]}
          >
            {submitting ? (
              <ActivityIndicator color="#052e16" />
            ) : (
              <Text style={styles.buttonText}>INGRESAR CON MI DNI</Text>
            )}
          </Pressable>
        </View>

        <Text style={styles.footerText}>
          Si tu DNI no aparece habilitado, comunícate con RR.HH. del fundo.
        </Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090b",
  },
  inner: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 28,
  },
  brandBlock: {
    alignItems: "center",
    gap: 10,
  },
  brandLogo: {
    width: 220,
    height: 51,
  },
  brandSubtitle: {
    fontSize: 13,
    color: "#a1a1aa",
    textAlign: "center",
  },
  card: {
    backgroundColor: "#18181b",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 20,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: "#fafafa",
  },
  cardHint: {
    fontSize: 13,
    color: "#a1a1aa",
    lineHeight: 19,
  },
  input: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3f3f46",
    backgroundColor: "#09090b",
    paddingHorizontal: 16,
    fontSize: 22,
    fontWeight: "700",
    color: "#fafafa",
    letterSpacing: 4,
    textAlign: "center",
  },
  errorText: {
    color: "#f87171",
    fontSize: 13,
    textAlign: "center",
  },
  button: {
    height: 52,
    borderRadius: 12,
    backgroundColor: "#22c55e",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "#052e16",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  footerText: {
    color: "#71717a",
    fontSize: 12,
    textAlign: "center",
  },
});
