import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";

import { PetCareColors } from "@/constants/styles";
import { getPetPhotoPublicUrl } from "@/lib/cloud-pet-photos";
import {
  fetchCatalogPets,
  getCatalogErrorMessage,
  type CatalogPet,
} from "@/lib/catalog-pets";

export default function CatalogScreen() {
  const [pets, setPets] = useState<CatalogPet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState("");

  const loadCatalog = useCallback(async () => {
    setError("");
    try {
      setPets(await fetchCatalogPets());
    } catch (loadError) {
      setError(getCatalogErrorMessage(loadError));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    void fetchCatalogPets()
      .then((data) => {
        if (isMounted) {
          setPets(data);
        }
      })
      .catch((loadError: unknown) => {
        if (isMounted) {
          setError(getCatalogErrorMessage(loadError));
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <SafeAreaView style={screenStyles.safeArea}>
      <ScrollView
        contentContainerStyle={screenStyles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              void loadCatalog();
            }}
            tintColor={PetCareColors.secondary}
          />
        }
      >
        <View style={screenStyles.header}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/")}
            style={screenStyles.backButton}
          >
            <Text style={screenStyles.backText}>‹ Beranda</Text>
          </Pressable>
          <Text style={screenStyles.eyebrow}>PET CARE</Text>
          <Text style={screenStyles.title}>Katalog Hewan</Text>
          <Text style={screenStyles.subtitle}>
            Lihat contoh profil hewan peliharaan.
          </Text>
        </View>

        {error ? (
          <View style={screenStyles.errorBox}>
            <Text style={screenStyles.errorText}>{error}</Text>
            <Pressable
              onPress={() => {
                setIsLoading(true);
                void loadCatalog();
              }}
            >
              <Text style={screenStyles.retryText}>Coba lagi</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <ActivityIndicator
            color={PetCareColors.secondary}
            style={screenStyles.loader}
          />
        ) : null}

        {!isLoading && !error && pets.length === 0 ? (
          <View style={screenStyles.emptyState}>
            <Text style={screenStyles.emptyTitle}>Katalog masih kosong</Text>
            <Text style={screenStyles.subtitle}>
              Contoh hewan akan tampil di sini setelah tersedia.
            </Text>
          </View>
        ) : null}

        {pets.map((pet) => (
          <View key={pet.id} style={screenStyles.petCard}>
            {pet.photo_path ? (
              <Image
                source={{ uri: getPetPhotoPublicUrl(pet.photo_path) }}
                style={screenStyles.petImage}
                accessibilityLabel={`Foto ${pet.name}`}
              />
            ) : (
              <View style={screenStyles.petIcon}>
                <Text style={screenStyles.petEmoji}>🐾</Text>
              </View>
            )}
            <View style={screenStyles.petInfo}>
              <Text style={screenStyles.petName}>{pet.name}</Text>
              <Text style={screenStyles.petType}>
                {pet.type} · {pet.age} tahun
              </Text>
              {pet.description ? (
                <Text style={screenStyles.description}>{pet.description}</Text>
              ) : null}
              {pet.country ? (
                <Text style={screenStyles.country}>Asal: {pet.country}</Text>
              ) : null}
            </View>
          </View>
        ))}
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
  header: {
    marginBottom: 22,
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
    lineHeight: 20,
  },
  petCard: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 18,
    backgroundColor: PetCareColors.card,
  },
  petIcon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    backgroundColor: PetCareColors.softPink,
  },
  petEmoji: {
    fontSize: 25,
  },
  petImage: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: PetCareColors.softPink,
  },
  petInfo: {
    flex: 1,
  },
  petName: {
    color: PetCareColors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
  },
  petType: {
    marginTop: 4,
    color: PetCareColors.secondary,
    fontSize: 13,
    fontWeight: "600",
  },
  description: {
    marginTop: 7,
    color: PetCareColors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  country: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 12,
  },
  loader: {
    marginVertical: 28,
  },
  emptyState: {
    padding: 22,
    borderRadius: 18,
    backgroundColor: PetCareColors.card,
    alignItems: "center",
  },
  emptyTitle: {
    color: PetCareColors.textPrimary,
    fontWeight: "700",
    fontSize: 16,
  },
  errorBox: {
    padding: 16,
    borderRadius: 14,
    backgroundColor: PetCareColors.errorBackground,
  },
  errorText: {
    color: PetCareColors.error,
    lineHeight: 20,
  },
  retryText: {
    marginTop: 10,
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
});
