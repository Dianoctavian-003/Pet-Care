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

import { useAuth } from "@/context/AuthContext";
import { PetCareColors } from "@/constants/styles";
import {
  getSupabaseClient,
  supabaseConfigurationError,
} from "@/lib/supabase";

function getErrorMessage(error: unknown): string {
  const message =
    error instanceof Error ? error.message : "Terjadi kesalahan. Coba lagi.";
  const normalizedMessage = message.toLowerCase();

  if (
    normalizedMessage.includes("invalid login credentials") ||
    normalizedMessage.includes("invalid_credentials")
  ) {
    return "Email atau kata sandi salah. Periksa kembali lalu coba lagi.";
  }
  if (
    normalizedMessage.includes("user already registered") ||
    normalizedMessage.includes("already been registered")
  ) {
    return "Email ini sudah terdaftar. Silakan masuk.";
  }
  if (normalizedMessage.includes("email not confirmed")) {
    return "Email belum dikonfirmasi. Periksa kotak masuk email kamu.";
  }

  return message;
}

export default function LoginScreen() {
  const { authError, authNotice, setAuthNotice } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const submit = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMessage("Email dan kata sandi wajib diisi.");
      return;
    }
    if (isRegistering && !fullName.trim()) {
      setErrorMessage("Nama pemilik hewan wajib diisi.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setAuthNotice(null);

    try {
      const client = getSupabaseClient();
      if (isRegistering) {
        const { data, error } = await client.auth.signUp({
          email: cleanEmail,
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error) {
          throw error;
        }
        setAuthNotice(
          data.session
            ? "Akun berhasil dibuat. Selamat datang di Pet Care!"
            : "Akun berhasil dibuat. Periksa email untuk konfirmasi sebelum masuk.",
        );
        setIsRegistering(false);
        setPassword("");
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          throw error;
        }
        setAuthNotice("Berhasil masuk. Selamat datang kembali di Pet Care!");
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const configurationMessage = supabaseConfigurationError;
  const isConfigured = !configurationMessage;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.emoji}>🐾</Text>
          <Text style={styles.title}>Pet Care</Text>
          <Text style={styles.subtitle}>
            {isRegistering
              ? "Buat akun untuk menyimpan data hewan peliharaan Anda."
              : "Masuk untuk mengelola data hewan peliharaan Anda."}
          </Text>

          {configurationMessage ? (
            <Text style={styles.error}>
              {configurationMessage}
              {"\n\n"}
              Salin .env.example menjadi .env, isi URL dan anon key dari
              Supabase, lalu mulai ulang Expo.
            </Text>
          ) : null}
          {authError && !configurationMessage ? (
            <Text style={styles.error}>{authError}</Text>
          ) : null}
          {authNotice ? (
            <Text style={styles.success}>{authNotice}</Text>
          ) : null}
          {errorMessage ? (
            <Text style={styles.error}>{errorMessage}</Text>
          ) : null}

          {isRegistering ? (
            <TextInput
              style={styles.input}
              placeholder="Nama pemilik"
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
              editable={isConfigured && !isSubmitting}
              maxLength={80}
            />
          ) : null}
          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            editable={isConfigured && !isSubmitting}
          />
          <TextInput
            style={styles.input}
            placeholder="Kata sandi"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={isRegistering ? "new-password" : "current-password"}
            editable={isConfigured && !isSubmitting}
          />

          <Pressable
            style={[
              styles.primaryButton,
              (!isConfigured || isSubmitting) && styles.disabled,
            ]}
            onPress={() => void submit()}
            disabled={isSubmitting || !isConfigured}
          >
            {isSubmitting ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {isRegistering ? "Buat Akun" : "Masuk"}
              </Text>
            )}
          </Pressable>
          <Pressable
            style={[
              styles.switchButton,
              !isConfigured && styles.disabledSwitchButton,
            ]}
            onPress={() => {
              setIsRegistering((current) => !current);
              setAuthNotice(null);
              setErrorMessage("");
            }}
            disabled={isSubmitting || !isConfigured}
          >
            <Text
              style={[
                styles.switchText,
                !isConfigured && styles.disabledSwitchText,
              ]}
            >
              {isRegistering
                ? "Sudah punya akun? Masuk"
                : "Belum punya akun? Daftar"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: PetCareColors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 22,
  },
  card: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 440,
    padding: 24,
    borderRadius: 22,
    backgroundColor: PetCareColors.card,
    borderWidth: 1,
    borderColor: PetCareColors.border,
  },
  emoji: {
    fontSize: 44,
    textAlign: "center",
  },
  title: {
    marginTop: 8,
    color: PetCareColors.secondary,
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 20,
    color: PetCareColors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  input: {
    marginBottom: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    backgroundColor: "#FFFBFD",
    color: PetCareColors.textPrimary,
    fontSize: 15,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
    borderRadius: 12,
    backgroundColor: PetCareColors.secondary,
  },
  disabled: {
    opacity: 0.6,
    backgroundColor: "#B8A7AF",
  },
  disabledSwitchButton: {
    opacity: 0.5,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  switchButton: {
    alignItems: "center",
    paddingVertical: 14,
  },
  switchText: {
    color: PetCareColors.secondary,
    fontWeight: "600",
  },
  disabledSwitchText: {
    color: PetCareColors.textSecondary,
  },
  error: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FEE4E2",
    color: "#B42318",
    lineHeight: 20,
  },
  success: {
    marginBottom: 12,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#E5F5ED",
    color: "#246B45",
    lineHeight: 20,
  },
});
