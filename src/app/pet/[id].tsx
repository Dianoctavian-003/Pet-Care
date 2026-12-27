import { useEffect, useRef, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { PetReminderSection } from "@/components/pet-reminder-section";
import { useAuth } from "@/context/AuthContext";
import { styles } from "../../constants/styles";
import { loadLocalPetPhotos } from "@/lib/local-pet-photos";

export default function PetDetailsScreen() {
  const { isAdmin, isRoleLoading, roleError } = useAuth();
  const { id, name, type, age, country, description } = useLocalSearchParams<{
    id?: string;
    name?: string;
    type?: string;
    age?: string;
    country?: string;
    description?: string;
  }>();
  const [photoResult, setPhotoResult] = useState<{
    petId: string;
    uri: string | null;
    error: string;
  } | null>(null);
  const photoUriRef = useRef<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    photoUriRef.current = null;

    if (!id) {
      return () => {
        isMounted = false;
      };
    }

    void loadLocalPetPhotos([id])
      .then((photos) => {
        const loadedPhotoUri = photos[id] ?? null;
        if (isMounted) {
          photoUriRef.current = loadedPhotoUri;
          setPhotoResult({ petId: id, uri: loadedPhotoUri, error: "" });
        } else if (
          Platform.OS === "web" &&
          loadedPhotoUri?.startsWith("blob:")
        ) {
          URL.revokeObjectURL(loadedPhotoUri);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setPhotoResult({
            petId: id,
            uri: null,
            error:
              error instanceof Error
                ? `Foto lokal tidak dapat dimuat: ${error.message}`
                : "Foto lokal tidak dapat dimuat.",
          });
        }
      });

    return () => {
      isMounted = false;
      const currentPhotoUri = photoUriRef.current;
      if (Platform.OS === "web" && currentPhotoUri?.startsWith("blob:")) {
        URL.revokeObjectURL(currentPhotoUri);
      }
      photoUriRef.current = null;
    };
  }, [id]);
  const currentPhoto = photoResult?.petId === id ? photoResult : null;
  const photoUri = currentPhoto?.uri ?? null;
  const photoError = currentPhoto?.error ?? "";

  const hasAge = age !== undefined && age.trim() !== "";
  const validAge =
    !hasAge || (Number.isInteger(Number(age)) && Number(age) >= 0);

  if (!id || !name || !type || !validAge) {
    return (
      <ScrollView contentContainerStyle={styles.detailContainer}>
        <Text style={styles.sectionTitle}>Detail hewan tidak tersedia.</Text>
        <Pressable
          style={styles.detailBackButton}
          onPress={() => router.back()}
        >
          <Text style={styles.detailBackText}>← Kembali</Text>
        </Pressable>
        <Pressable
          style={styles.detailReplaceButton}
          onPress={() => router.replace("/")}
        >
          <Text style={styles.buttonText}>Ke Hewan Saya</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.detailContainer}>
      <Pressable
        style={styles.detailBackButton}
        onPress={() => router.back()}
      >
        <Text style={styles.detailBackText}>← Kembali</Text>
      </Pressable>

      <View style={styles.detailCard}>
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={styles.detailImage}
            accessibilityLabel={`Foto ${name}`}
          />
        ) : (
          <Text style={styles.detailEmoji}>🐾</Text>
        )}
        <Text style={styles.detailName}>{name}</Text>
        <Text style={styles.detailType}>{type}</Text>
        <Text style={styles.detailAge}>
          Umur:{" "}
          {hasAge
            ? `${Number(age)} tahun`
            : "Belum diisi"}
        </Text>
        <Text style={styles.petCountry}>
          Asal: {country || "Belum diisi"}
        </Text>
        <Text style={styles.detailDescription}>
          {description?.trim() || "Belum ada deskripsi."}
        </Text>
      </View>

      {photoError ? <Text style={styles.formError}>{photoError}</Text> : null}
      {!isRoleLoading && !roleError && !isAdmin ? (
        <PetReminderSection pets={[{ id, name }]} petId={id} />
      ) : null}

      <Pressable
        style={styles.detailReplaceButton}
        onPress={() => router.replace("/")}
      >
        <Text style={styles.buttonText}>Kembali ke Hewan Saya</Text>
      </Pressable>
    </ScrollView>
  );
}
