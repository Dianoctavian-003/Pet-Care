import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { registerForPushNotificationsAsync } from "@/lib/push-notifications";
import { useAuth } from "@/context/AuthContext";
import { PetCareColors } from "@/constants/styles";
import { getSupabaseClient } from "@/lib/supabase";

export default function PushScreen() {
  const { user } = useAuth();
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [pushTitle, setPushTitle] = useState("Pet Care");
  const [pushBody, setPushBody] = useState("Permintaan push uji dari Pet Care.");
  const [delaySeconds, setDelaySeconds] = useState("10");

  const registerToken = async () => {
    setIsRegistering(true);
    setError("");
    setNotice("");
    try {
      const pushToken = await registerForPushNotificationsAsync();
      setToken(pushToken);
      if (!user) {
        throw new Error("Sesi pengguna tidak ditemukan.");
      }

      const { error: saveError } = await getSupabaseClient()
        .from("push_tokens")
        .upsert(
          {
            user_id: user.id,
            expo_push_token: pushToken,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" },
        );
      if (saveError) {
        throw saveError;
      }
      setNotice("Token push berhasil didaftarkan.");
    } catch (registrationError) {
      setError(
        registrationError instanceof Error
          ? registrationError.message
          : "Gagal mendaftarkan token push.",
      );
    } finally {
      setIsRegistering(false);
    }
  };

  const sendRemotePush = async () => {
    setIsSending(true);
    setError("");
    setNotice("");
    try {
      if (!user) {
        throw new Error("Sesi pengguna tidak ditemukan.");
      }

      const title = pushTitle.trim();
      const body = pushBody.trim();
      const delay = Number(delaySeconds);
      if (!title || !body) {
        throw new Error("Judul dan isi notifikasi wajib diisi.");
      }
      if (!Number.isFinite(delay) || delay < 0) {
        throw new Error("Jeda harus berupa angka detik minimal 0.");
      }
      if (!Number.isInteger(delay)) {
        throw new Error("Jeda harus berupa bilangan bulat.");
      }

      if (delay > 60) {
        throw new Error("Jeda maksimal untuk tes push adalah 60 detik.");
      }

      setNotice(
        delay > 0
          ? `Push akan dikirim dari server setelah ${delay} detik.`
          : "Mengirim push dari server...",
      );

      const { data, error: requestError } = await getSupabaseClient().functions
        .invoke("send-push-test", {
          body: {
            title,
            body,
            delaySeconds: delay,
          },
        });
      if (requestError) {
        let message = requestError.message;
        if (
          "context" in requestError &&
          requestError.context instanceof Response
        ) {
          const responseBody: unknown = await requestError.context
            .clone()
            .json()
            .catch(() => null);
          if (
            typeof responseBody === "object" &&
            responseBody !== null &&
            "error" in responseBody &&
            typeof responseBody.error === "string"
          ) {
            message = responseBody.error;
            if (
              "code" in responseBody &&
              typeof responseBody.code === "string"
            ) {
              message += ` (${responseBody.code})`;
            }
          }
        }
        throw new Error(message);
      }

      if (
        typeof data !== "object" ||
        data === null ||
        !("ticketId" in data) ||
        typeof data.ticketId !== "string"
      ) {
        throw new Error("Respons pengiriman push dari server tidak valid.");
      }
      setNotice(
        `Expo menerima push (ticket ${data.ticketId}). Ini belum memastikan notifikasi tampil di perangkat.`,
      );
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? `Push remote gagal: ${sendError.message}`
          : "Push remote gagal dikirim.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const copyToken = async () => {
    setError("");
    setNotice("");
    try {
      await Clipboard.setStringAsync(token);
      setNotice("Token berhasil disalin.");
    } catch (copyError) {
      setError(
        copyError instanceof Error
          ? `Token tidak dapat disalin: ${copyError.message}`
          : "Token tidak dapat disalin.",
      );
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ Kembali</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.eyebrow}>PET CARE</Text>
          <Text style={styles.title}>Token Push</Text>
          <Text style={styles.description}>
            Daftarkan perangkat untuk mendapatkan Expo Push Token. Token ini
            dapat dipakai untuk menguji notifikasi jarak jauh.
          </Text>

          {Platform.OS === "web" ? (
            <Text style={styles.info}>
              Pendaftaran token push memerlukan aplikasi iOS atau Android di
              perangkat fisik.
            </Text>
          ) : null}
          {Platform.OS === "android" ? (
            <Text style={styles.info}>
              Untuk push jarak jauh di Android, gunakan development build;
              Expo Go hanya mendukung notifikasi lokal.
            </Text>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}
          {notice ? <Text style={styles.notice}>{notice}</Text> : null}

          <Pressable
            accessibilityRole="button"
            disabled={isRegistering || Platform.OS === "web"}
            onPress={() => void registerToken()}
            style={[
              styles.primaryButton,
              (isRegistering || Platform.OS === "web") && styles.disabled,
            ]}
          >
            {isRegistering ? (
              <ActivityIndicator color={PetCareColors.card} />
            ) : (
              <Text style={styles.primaryButtonText}>Daftarkan Token</Text>
            )}
          </Pressable>

          {token ? (
            <View style={styles.tokenSection}>
              <Text style={styles.tokenLabel}>Expo Push Token</Text>
              <Text selectable style={styles.tokenValue}>
                {token}
              </Text>
              <Text style={styles.tokenLabel}>Judul Notifikasi</Text>
              <TextInput
                style={styles.input}
                value={pushTitle}
                onChangeText={setPushTitle}
                editable={!isSending}
                maxLength={80}
              />
              <Text style={styles.tokenLabel}>Isi Notifikasi</Text>
              <TextInput
                style={[styles.input, styles.messageInput]}
                value={pushBody}
                onChangeText={setPushBody}
                editable={!isSending}
                multiline
                maxLength={240}
              />
              <Text style={styles.tokenLabel}>Jeda (detik)</Text>
              <TextInput
                style={styles.input}
                value={delaySeconds}
                onChangeText={setDelaySeconds}
                editable={!isSending}
                keyboardType="number-pad"
                placeholder="Contoh: 10"
              />
              <Pressable
                accessibilityRole="button"
                onPress={() => void copyToken()}
                style={styles.secondaryButton}
              >
                <Text style={styles.secondaryButtonText}>Salin Token</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={isSending || !user}
                onPress={() => void sendRemotePush()}
                style={[
                  styles.secondaryButton,
                  (isSending || !user) && styles.disabled,
                ]}
              >
                {isSending ? (
                  <ActivityIndicator color={PetCareColors.secondary} />
                ) : (
                  <Text style={styles.secondaryButtonText}>
                    Kirim Push Setelah Jeda
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PetCareColors.background,
  },
  content: {
    flexGrow: 1,
    padding: 20,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingRight: 12,
  },
  backText: {
    color: PetCareColors.secondary,
    fontSize: 16,
    fontWeight: "700",
  },
  card: {
    marginTop: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 20,
    backgroundColor: PetCareColors.card,
  },
  eyebrow: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  title: {
    marginTop: 6,
    color: PetCareColors.textPrimary,
    fontSize: 28,
    fontWeight: "800",
  },
  description: {
    marginTop: 8,
    color: PetCareColors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  info: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FFF3D6",
    color: "#75520A",
    fontSize: 13,
    lineHeight: 19,
  },
  error: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#FEE4E2",
    color: PetCareColors.error,
    fontSize: 13,
    lineHeight: 19,
  },
  notice: {
    marginTop: 14,
    padding: 12,
    borderRadius: 10,
    backgroundColor: PetCareColors.successBackground,
    color: PetCareColors.success,
    fontSize: 13,
  },
  primaryButton: {
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: PetCareColors.secondary,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.55,
  },
  tokenSection: {
    marginTop: 22,
  },
  tokenLabel: {
    color: PetCareColors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  tokenValue: {
    marginTop: 8,
    padding: 12,
    borderRadius: 10,
    backgroundColor: PetCareColors.softPink,
    color: PetCareColors.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
  input: {
    marginTop: 8,
    marginBottom: 14,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    backgroundColor: PetCareColors.card,
    color: PetCareColors.textPrimary,
  },
  messageInput: {
    minHeight: 76,
    textAlignVertical: "top",
  },
  secondaryButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
  },
  secondaryButtonText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
});
