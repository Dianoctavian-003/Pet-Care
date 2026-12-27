import { router } from "expo-router";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AdminCatalogManager } from "@/components/admin-catalog-manager";
import { PetCareColors } from "@/constants/styles";
import { useAuth } from "@/context/AuthContext";

export default function AdminCatalogScreen() {
  const { isAdmin, isRoleLoading } = useAuth();

  if (isRoleLoading || !isAdmin) {
    return (
      <SafeAreaView style={styles.safeArea}>
        {!isRoleLoading ? (
          <Text style={styles.error}>Halaman ini hanya untuk Admin Global.</Text>
        ) : (
          <ActivityIndicator color={PetCareColors.secondary} />
        )}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/")}
          style={styles.backButton}
        >
          <Text style={styles.backText}>‹ Beranda Admin</Text>
        </Pressable>
        <AdminCatalogManager />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    justifyContent: "center",
    backgroundColor: PetCareColors.background,
  },
  content: {
    flexGrow: 1,
    paddingBottom: 30,
  },
  backButton: {
    alignSelf: "flex-start",
    marginLeft: 20,
    marginTop: 8,
    paddingVertical: 8,
    paddingRight: 16,
  },
  backText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  error: {
    padding: 20,
    color: PetCareColors.error,
    textAlign: "center",
  },
});
