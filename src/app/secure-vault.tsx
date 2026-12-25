import { router } from "expo-router";
import { Pressable, ScrollView, Text } from "react-native";

import { SecureVaultDemo } from "@/components/secure-vault-demo";
import { styles } from "@/constants/styles";

export default function SecureVaultScreen() {
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.detailContainer}
    >
      <Pressable
        style={styles.detailBackButton}
        onPress={() => router.back()}
      >
        <Text style={styles.detailBackText}>← Kembali</Text>
      </Pressable>
      <Text style={styles.sectionTitle}>Demo Secure Token</Text>
      <Text style={styles.subtitle}>
        Contoh menyimpan token demo dengan SecureStore di perangkat.
      </Text>
      <SecureVaultDemo />
    </ScrollView>
  );
}