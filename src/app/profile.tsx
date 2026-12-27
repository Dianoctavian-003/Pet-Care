import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";

import { PetCareColors } from "@/constants/styles";
import { useAuth } from "@/context/AuthContext";

function ProfileMenuItem({
  title,
  description,
  onPress,
}: {
  title: string;
  description: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        screenStyles.menuItem,
        pressed && screenStyles.pressed,
      ]}
    >
      <View style={screenStyles.menuCopy}>
        <Text style={screenStyles.menuTitle}>{title}</Text>
        <Text style={screenStyles.menuDescription}>{description}</Text>
      </View>
      <Text style={screenStyles.chevron}>›</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const {
    user,
    isAdmin,
    isRoleLoading,
    roleError,
    signOut,
  } = useAuth();
  const [error, setError] = useState("");
  const fullName =
    typeof user?.user_metadata?.full_name === "string"
      ? user.user_metadata.full_name
      : "";

  const handleSignOut = async () => {
    setError("");
    try {
      await signOut();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : "Tidak dapat keluar dari akun.",
      );
    }
  };

  return (
    <SafeAreaView style={screenStyles.safeArea}>
      <ScrollView contentContainerStyle={screenStyles.content}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace("/")}
          style={screenStyles.backButton}
        >
          <Text style={screenStyles.backText}>‹ Beranda</Text>
        </Pressable>

        <Text style={screenStyles.eyebrow}>PET CARE</Text>
        <Text style={screenStyles.title}>Profil</Text>
        <Text style={screenStyles.subtitle}>
          Akun dan pengaturan aplikasi.
        </Text>

        <View style={screenStyles.accountCard}>
          <Text style={screenStyles.sectionLabel}>Informasi Akun</Text>
          <Text style={screenStyles.name}>{fullName || "Pemilik hewan"}</Text>
          <Text style={screenStyles.email}>{user?.email ?? "-"}</Text>
          <View style={screenStyles.roleBadge}>
            {isRoleLoading ? (
              <ActivityIndicator color={PetCareColors.secondary} size="small" />
            ) : (
              <Text style={screenStyles.roleText}>
                {roleError
                  ? "Role belum terverifikasi"
                  : isAdmin
                    ? "Admin Global"
                    : "User"}
              </Text>
            )}
          </View>
          {roleError ? (
            <Text style={screenStyles.errorText}>
              Role akun tidak dapat diverifikasi: {roleError}
            </Text>
          ) : null}
        </View>

        {error ? <Text style={screenStyles.errorText}>{error}</Text> : null}

        <Text style={screenStyles.sectionLabel}>Menu</Text>
        <ProfileMenuItem
          title="Pengaturan Notifikasi"
          description="Push Notifications dan token perangkat."
          onPress={() => router.push("/push")}
        />
        <ProfileMenuItem
          title="Developer Tools"
          description="Demo penyimpanan token aman untuk demonstrasi."
          onPress={() => router.push("/secure-vault")}
        />
        {!isRoleLoading && isAdmin ? (
          <ProfileMenuItem
            title="Kelola Katalog"
            description="Tambah, ubah, dan hapus katalog contoh hewan."
            onPress={() => router.push("/admin/catalog")}
          />
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void handleSignOut()}
          style={screenStyles.signOutButton}
        >
          <Text style={screenStyles.signOutText}>Keluar dari akun</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const screenStyles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: PetCareColors.background,
  },
  content: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 36,
  },
  backButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingRight: 16,
    marginBottom: 14,
  },
  backText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  eyebrow: {
    color: PetCareColors.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  title: {
    marginTop: 4,
    color: PetCareColors.textPrimary,
    fontSize: 27,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 6,
    color: PetCareColors.textSecondary,
    fontSize: 14,
  },
  accountCard: {
    marginTop: 22,
    marginBottom: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 20,
    backgroundColor: PetCareColors.card,
  },
  sectionLabel: {
    marginBottom: 12,
    color: PetCareColors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  name: {
    color: PetCareColors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  email: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 14,
  },
  roleBadge: {
    alignSelf: "flex-start",
    minHeight: 30,
    justifyContent: "center",
    marginTop: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: PetCareColors.softPink,
  },
  roleText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    padding: 16,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 16,
    backgroundColor: PetCareColors.card,
  },
  menuCopy: {
    flex: 1,
  },
  menuTitle: {
    color: PetCareColors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  menuDescription: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  chevron: {
    marginLeft: 12,
    color: PetCareColors.primary,
    fontSize: 26,
  },
  pressed: {
    opacity: 0.75,
  },
  signOutButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48,
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: PetCareColors.softPink,
  },
  signOutText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  errorText: {
    marginTop: 10,
    color: PetCareColors.error,
    fontSize: 13,
    lineHeight: 19,
  },
});
