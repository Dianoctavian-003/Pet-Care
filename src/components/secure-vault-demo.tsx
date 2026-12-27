import { useState } from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";
import { PetCareColors } from "@/constants/styles";

const TOKEN_KEY = "pet-care-demo-token";

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Terjadi kesalahan penyimpanan.";
}

export function SecureVaultDemo() {
  const [input, setInput] = useState("");
  const [storedToken, setStoredToken] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const isNative = Platform.OS !== "web";

  const saveToken = async () => {
    if (!isNative) {
      setStatus("SecureStore tersedia di perangkat Expo Go, bukan browser.");
      return;
    }
    if (!input.trim()) {
      setStatus("Masukkan token demo terlebih dahulu.");
      return;
    }
    try {
      await SecureStore.setItemAsync(TOKEN_KEY, input.trim());
      setInput("");
      setStoredToken(null);
      setStatus("Token demo tersimpan di SecureStore.");
    } catch (error) {
      setStatus(`Gagal menyimpan: ${getErrorMessage(error)}`);
    }
  };

  const loadToken = async () => {
    if (!isNative) {
      setStatus("SecureStore tersedia di perangkat Expo Go, bukan browser.");
      return;
    }
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      setStoredToken(token);
      setStatus(token ? "Token demo berhasil dibaca." : "Belum ada token demo.");
    } catch (error) {
      setStatus(`Gagal membaca: ${getErrorMessage(error)}`);
    }
  };

  const deleteToken = async () => {
    if (!isNative) {
      setStatus("SecureStore tersedia di perangkat Expo Go, bukan browser.");
      return;
    }
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      setStoredToken(null);
      setStatus("Token demo dihapus dari SecureStore.");
    } catch (error) {
      setStatus(`Gagal menghapus: ${getErrorMessage(error)}`);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Demo SecureStore</Text>
      <Text style={styles.description}>
        Gunakan token contoh saja, jangan masukkan token atau kata sandi asli.
      </Text>
      <TextInput
        style={styles.input}
        value={input}
        onChangeText={setInput}
        placeholder="Token demo"
        placeholderTextColor="#806A74"
        autoCapitalize="none"
        secureTextEntry
      />
      <View style={styles.actions}>
        <Pressable style={styles.button} onPress={() => void saveToken()}>
          <Text style={styles.buttonText}>Simpan</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => void loadToken()}>
          <Text style={styles.buttonText}>Baca</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => void deleteToken()}>
          <Text style={styles.buttonText}>Hapus</Text>
        </Pressable>
      </View>
      {status ? <Text style={styles.status}>{status}</Text> : null}
      {storedToken ? (
        <Text style={styles.token}>Nilai token: {storedToken}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 16,
    backgroundColor: PetCareColors.card,
  },
  title: {
    color: PetCareColors.secondary,
    fontSize: 18,
    fontWeight: "700",
  },
  description: {
    marginTop: 6,
    marginBottom: 12,
    color: PetCareColors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  input: {
    padding: 11,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    backgroundColor: "#FFFBFD",
  },
  actions: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  button: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 9,
    backgroundColor: PetCareColors.secondary,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  status: {
    marginTop: 10,
    color: PetCareColors.success,
  },
  token: {
    marginTop: 6,
    color: PetCareColors.textPrimary,
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
  },
});
