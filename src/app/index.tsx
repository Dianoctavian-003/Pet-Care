import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AdminHomeSections,
  AdminReminderInboxSection,
} from "@/components/admin-home-sections";
import { PetReminderSection } from "@/components/pet-reminder-section";
import { PetPhotoPicker } from "@/components/pet-photo-picker";
import { PetCareColors, styles } from "@/constants/styles";
import { useAuth } from "@/context/AuthContext";
import {
  loadLocalPetPhotos,
  removeLocalPetPhoto,
  saveLocalPetPhoto,
} from "@/lib/local-pet-photos";
import { cancelPetRemindersForPet } from "@/lib/pet-reminders";
import { getSupabaseClient } from "@/lib/supabase";
import {
  getPetPhotoPublicUrl,
  removePetPhoto,
  uploadPetPhoto,
} from "@/lib/cloud-pet-photos";
import { fetchSupabasePetsRest } from "@/lib/supabase-rest-pets";

interface Pet {
  id: string;
  name: string;
  type: string;
  age: number;
  country: string | null;
  description: string;
  photo_path: string | null;
  legacy_catalog_id: string | null;
}

function getErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "Terjadi kesalahan saat memuat data hewan.";
  const normalizedMessage = message.toLowerCase();

  if (
    normalizedMessage.includes("pets") &&
    (normalizedMessage.includes("does not exist") ||
      normalizedMessage.includes("could not find the table"))
  ) {
    return "Tabel pets belum tersedia. Jalankan supabase/schema.sql di SQL Editor Supabase.";
  }
  if (
    normalizedMessage.includes("description") &&
    (normalizedMessage.includes("column") ||
      normalizedMessage.includes("schema cache"))
  ) {
    return "Kolom deskripsi belum tersedia. Jalankan ulang supabase/schema.sql di SQL Editor Supabase.";
  }
  if (
    normalizedMessage.includes("row-level security") ||
    normalizedMessage.includes("permission denied")
  ) {
    return "Akses ke data hewan ditolak. Periksa kebijakan akses (RLS) tabel pets di Supabase.";
  }
  return message;
}

export default function HomeScreen() {
  const { isRoleLoading } = useAuth();
  if (isRoleLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator
          color={PetCareColors.secondary}
          style={{ marginVertical: 20 }}
        />
      </SafeAreaView>
    );
  }
  return <UserHomeScreen />;
}

function UserHomeScreen() {
  const {
    user,
    session,
    authNotice,
    setAuthNotice,
    isAdmin,
    roleError,
  } = useAuth();
  const [pets, setPets] = useState<Pet[]>([]);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [petName, setPetName] = useState("");
  const [petType, setPetType] = useState("");
  const [petAge, setPetAge] = useState("");
  const [petCountry, setPetCountry] = useState("");
  const [petDescription, setPetDescription] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [localPhotos, setLocalPhotos] = useState<Record<string, string>>({});
  const [editId, setEditId] = useState<string | null>(null);
  const [formOwnerId, setFormOwnerId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteOwnerId, setDeleteOwnerId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  const setLocalPetPhoto = (petId: string, uri: string | null) => {
    setLocalPhotos((currentPhotos) => {
      const nextPhotos = { ...currentPhotos };
      if (uri) {
        nextPhotos[petId] = uri;
      } else {
        delete nextPhotos[petId];
      }
      return nextPhotos;
    });
  };

  const restorePetPhotos = useCallback(async (petList: Pet[]) => {
    try {
      const localPhotos = await loadLocalPetPhotos(petList.map((pet) => pet.id));
      const photos = { ...localPhotos };
      for (const pet of petList) {
        if (pet.photo_path) {
          photos[pet.id] = getPetPhotoPublicUrl(pet.photo_path);
        }
      }
      return {
        photos,
        error: "",
      };
    } catch (error) {
      return {
        photos: {},
        error: `Foto lokal tidak dapat dimuat: ${getErrorMessage(error)}`,
      };
    }
  }, []);

  const persistPetPhoto = async (petId: string, uri: string | null) => {
    try {
      if (uri) {
        if (!user) {
          throw new Error("Sesi pengguna tidak ditemukan.");
        }
        if (!session?.user?.id) {
          throw new Error("Session user tidak ditemukan.");
        }
        const activeUserId = session.user.id;
        console.info("Upload foto", { activeUserId, petId });
        const photoPath = await uploadPetPhoto(activeUserId, petId, uri);
        const { error } = await getSupabaseClient()
          .from("pets")
          .update({ photo_path: photoPath })
          .eq("id", petId)
          .eq("user_id", activeUserId);
        if (error) {
          throw error;
        }
        setLocalPetPhoto(petId, await saveLocalPetPhoto(petId, uri));
      } else {
        if (!user) {
          throw new Error("Sesi pengguna tidak ditemukan.");
        }
        if (!session?.user?.id) {
          throw new Error("Session user tidak ditemukan.");
        }
        const activeUserId = session.user.id;
        await removePetPhoto(activeUserId, petId);
        const { error } = await getSupabaseClient()
          .from("pets")
          .update({ photo_path: null })
          .eq("id", petId)
          .eq("user_id", activeUserId);
        if (error) {
          throw error;
        }
        await removeLocalPetPhoto(petId);
        setLocalPetPhoto(petId, null);
      }
      setPhotoError("");
    } catch (error) {
      console.error("Foto gagal disimpan ke Supabase Storage:", error);
      const detail =
        error instanceof Error
          ? error.message
          : typeof error === "object" &&
              error !== null &&
              "message" in error &&
              typeof error.message === "string"
            ? error.message
            : String(error);
      setPhotoError(`Foto gagal disimpan: ${detail}`);
    }
  };

  const fetchPets = useCallback(async (): Promise<Pet[]> => {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
    const publishableKey =
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

    if (!supabaseUrl || !publishableKey) {
      throw new Error("Konfigurasi Supabase belum tersedia.");
    }
    if (!user || !session) {
      throw new Error("Sesi pengguna tidak ditemukan.");
    }

    return fetchSupabasePetsRest({
      url: supabaseUrl,
      publishableKey,
      accessToken: session.access_token,
      userId: user.id,
    });
  }, [session, user]);

  useEffect(() => {
    let isMounted = true;

    void fetchPets()
      .then(async (data) => {
        const restoredPhotos = await restorePetPhotos(data);
        if (isMounted) {
          setPets(data);
          setLocalPhotos(restoredPhotos.photos);
          setPhotoError(restoredPhotos.error);
          setLoadedUserId(user?.id ?? null);
          setLoadError("");
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setPets([]);
          setLoadedUserId(user?.id ?? null);
          setLoadError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [fetchPets, restorePetPhotos, user?.id]);

  useEffect(() => {
    if (!authNotice) {
      return;
    }

    const timeoutId = setTimeout(() => setAuthNotice(null), 4000);
    return () => clearTimeout(timeoutId);
  }, [authNotice, setAuthNotice]);

  const isUserDataReady = loadedUserId === user?.id;

  const refreshPets = async () => {
    setIsRefreshing(true);
    setLoadError("");
    try {
      const data = await fetchPets();
      const restoredPhotos = await restorePetPhotos(data);
      setPets(data);
      setLocalPhotos(restoredPhotos.photos);
      setPhotoError(restoredPhotos.error);
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setIsRefreshing(false);
    }
  };

  const resetForm = () => {
    setPetName("");
    setPetType("");
    setPetAge("");
    setPetCountry("");
    setPetDescription("");
    setPhotoUri(null);
    setEditId(null);
    setFormOwnerId(null);
    setFormError("");
    setShowForm(false);
  };

  const savePet = async () => {
    const name = petName.trim();
    const type = petType.trim();
    const age = Number(petAge);

    if (!name || !type || !petAge.trim()) {
      setFormError("Nama, jenis hewan, dan umur wajib diisi.");
      return;
    }

    if (!Number.isInteger(age) || age < 0) {
      setFormError("Umur harus berupa angka bulat minimal 0.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    setLoadError("");
    setNotice("");

    const previousPet = editId
      ? pets.find((pet) => pet.id === editId)
      : undefined;

    try {
      const petValues = {
        name,
        type,
        age,
        country: petCountry.trim() || null,
        description: petDescription.trim(),
      };

      if (editId) {
        if (!previousPet) {
          throw new Error("Data hewan tidak ditemukan. Muat ulang daftar.");
        }

        setPets((currentPets) =>
          currentPets.map((pet) =>
            pet.id === editId ? { ...pet, ...petValues } : pet,
          ),
        );

        const { data, error } = await getSupabaseClient()
          .from("pets")
          .update(petValues)
          .eq("id", editId)
          .select("id, name, type, age, country, description, photo_path, legacy_catalog_id")
          .single();

        if (error) {
          throw error;
        }

        setPets((currentPets) =>
          currentPets.map((pet) => (pet.id === editId ? data : pet)),
        );
        await persistPetPhoto(editId, photoUri);
        setNotice(`${name} berhasil diperbarui.`);
      } else {
        const { data, error } = await getSupabaseClient()
          .from("pets")
          .insert(petValues)
          .select("id, name, type, age, country, description, photo_path, legacy_catalog_id")
          .single();

        if (error) {
          throw error;
        }

        setPets((currentPets) => [data, ...currentPets]);
        await persistPetPhoto(data.id, photoUri);
        setNotice(`${name} berhasil ditambahkan.`);
      }

      resetForm();
    } catch (error) {
      if (previousPet) {
        setPets((currentPets) =>
          currentPets.map((pet) =>
            pet.id === previousPet.id ? previousPet : pet,
          ),
        );
      }
      setFormError(getErrorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const beginEdit = (pet: Pet) => {
    setEditId(pet.id);
    setFormOwnerId(user?.id ?? null);
    setPetName(pet.name);
    setPetType(pet.type);
    setPetAge(String(pet.age));
    setPetCountry(pet.country ?? "");
    setPetDescription(pet.description);
    setPhotoUri(localPhotos[pet.id] ?? null);
    setFormError("");
    setShowForm(true);
  };

  const confirmDelete = async () => {
    if (
      !deleteId ||
      !user ||
      deleteOwnerId !== user.id ||
      isDeleting
    ) {
      return;
    }

    const idToDelete = deleteId;
    setIsDeleting(true);
    setDeleteError("");
    setActionError("");
    setNotice("");

    try {
      await removePetPhoto(user.id, idToDelete);
      const { data, error } = await getSupabaseClient()
        .from("pets")
        .delete()
        .eq("id", idToDelete)
        .eq("user_id", user.id)
        .select("id")

      if (error) {
        throw error;
      }

      if (!data?.some((deletedRow) => deletedRow.id === idToDelete)) {
        throw new Error("Data hewan tidak ditemukan atau tidak dapat dihapus.");
      }

      setPets((currentPets) =>
        currentPets.filter((pet) => pet.id !== idToDelete),
      );
      setDeleteId(null);
      setDeleteOwnerId(null);

      const cleanupErrors: string[] = [];
      try {
        await removeLocalPetPhoto(idToDelete);
        setLocalPetPhoto(idToDelete, null);
      } catch (error) {
        cleanupErrors.push(
          `Foto lokal tidak terhapus: ${getErrorMessage(error)}`,
        );
      }

      try {
        await cancelPetRemindersForPet(idToDelete);
      } catch (error) {
        cleanupErrors.push(getErrorMessage(error));
      }

      setNotice("Data hewan berhasil dihapus.");
      if (cleanupErrors.length > 0) {
        setActionError(
          `Sebagian data lokal belum dibersihkan. ${cleanupErrors.join(" ")}`,
        );
      }
    } catch (error) {
      setDeleteError(getErrorMessage(error));
    } finally {
      setIsDeleting(false);
    }
  };

  const openPetDetails = (pet: Pet) => {
    router.push({
      pathname: "/pet/[id]",
      params: {
        id: pet.id,
        name: pet.name,
        type: pet.type,
        age: String(pet.age),
        country: pet.country ?? "",
        description: pet.description,
      },
    });
  };


  const renderPet = ({ item }: { item: Pet }) => (
    <View style={styles.petCard}>
      {localPhotos[item.id] ? (
        <Image
          source={{ uri: localPhotos[item.id] }}
          style={styles.petImage}
        />
      ) : (
        <Text style={styles.petEmoji}>🐾</Text>
      )}
      <View style={styles.petInfo}>
        <Text style={styles.petName}>{item.name}</Text>
        <Text style={styles.petType}>{item.type}</Text>
        <Text style={styles.petAge}>Umur: {item.age} tahun</Text>
        {item.description ? (
          <Text style={styles.petDescription}>{item.description}</Text>
        ) : null}
        <Text style={styles.petCountry}>
          Asal: {item.country || "Belum diisi"}
        </Text>
        <View style={styles.actionRow}>
          <Pressable
            style={styles.editButton}
            onPress={() => beginEdit(item)}
          >
            <Text style={styles.editText}>Edit</Text>
          </Pressable>
          <Pressable
            style={styles.detailButton}
            onPress={() => openPetDetails(item)}
          >
            <Text style={styles.detailText}>Detail</Text>
          </Pressable>

          <Pressable
            style={styles.deleteButton}
            onPress={() => {
              setDeleteId(item.id);
              setDeleteOwnerId(user?.id ?? null);
              setDeleteError("");
              setActionError("");
            }}
          >
            <Text style={styles.deleteText}>Hapus</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );

  const listHeader = (
    <View>
      <View style={styles.header}>
        <Text style={styles.logo}>🐾</Text>
        <View style={styles.headerTitle}>
          <Text style={styles.title}>Pet Care</Text>
          <Text style={styles.subtitle}>
            Halo, {user?.user_metadata?.full_name || user?.email}
          </Text>
        </View>
        {!isAdmin ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/catalog")}
            style={styles.navLink}
          >
            <Text style={styles.navLinkText}>Katalog</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push("/profile")}
          style={styles.navLink}
        >
          <Text style={styles.navLinkText}>Profil</Text>
        </Pressable>
      </View>

      {isAdmin && user ? (
        <AdminHomeSections userId={user.id} />
      ) : (
        <View style={styles.welcomeCard}>
          <Text style={styles.welcomeTitle}>Rawat teman berbulu Anda</Text>
          <Text style={styles.welcomeText}>
            Catat dan kelola informasi hewan peliharaan Anda dengan aman.
          </Text>
        </View>
      )}

      <Text style={styles.sectionTitle}>
        Hewan Saya
        {isUserDataReady && !loadError ? ` (${pets.length})` : ""}
      </Text>
      {roleError ? (
        <Text style={styles.formError}>
          Role akun tidak dapat diverifikasi: {roleError}
        </Text>
      ) : null}
      {authNotice ? <Text style={styles.notice}>{authNotice}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {actionError ? <Text style={styles.formError}>{actionError}</Text> : null}
      {photoError ? <Text style={styles.formError}>{photoError}</Text> : null}
      {isUserDataReady && loadError ? (
        <View style={styles.loadErrorCard}>
          <Text style={styles.loadErrorTitle}>Data hewan belum termuat</Text>
          <Text style={styles.loadErrorText}>{loadError}</Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => void refreshPets()}
            disabled={isRefreshing}
          >
            <Text style={styles.retryButtonText}>
              {isRefreshing ? "Memuat..." : "Coba lagi"}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {isLoading || !isUserDataReady ? (
        <ActivityIndicator
          color={PetCareColors.secondary}
          style={{ marginVertical: 20 }}
        />
      ) : null}
      {isUserDataReady && !loadError && pets.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateEmoji}>🐾</Text>
          <Text style={styles.emptyStateTitle}>Belum ada hewan</Text>
          <Text style={styles.emptyStateText}>
            Tambahkan profil hewan pertama untuk mulai mencatat perawatannya.
          </Text>
        </View>
      ) : null}
    </View>
  );

  const listFooter = (
    <View>
      {isUserDataReady &&
      (!showForm || formOwnerId !== user?.id) ? (
        <Pressable
          style={styles.button}
          onPress={() => {
            setPetName("");
            setPetType("");
            setPetAge("");
            setPetCountry("");
            setPetDescription("");
            setPhotoUri(null);
            setEditId(null);
            setFormOwnerId(user?.id ?? null);
            setFormError("");
            setShowForm(true);
          }}
        >
          <Text style={styles.buttonText}>+ Tambah Hewan</Text>
        </Pressable>
      ) : isUserDataReady && formOwnerId === user?.id ? (
        <View style={styles.form}>
          <Text style={styles.formTitle}>
            {editId ? "Perbarui Hewan" : "Tambah Hewan"}
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Nama hewan"
            placeholderTextColor={PetCareColors.textSecondary}
            value={petName}
            onChangeText={setPetName}
            maxLength={80}
          />
          <TextInput
            style={styles.input}
            placeholder="Jenis (kucing, anjing, ...)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={petType}
            onChangeText={setPetType}
            maxLength={50}
          />
          <TextInput
            style={styles.input}
            placeholder="Umur (tahun)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={petAge}
            onChangeText={setPetAge}
            keyboardType="number-pad"
          />
          <TextInput
            style={styles.input}
            placeholder="Asal (opsional)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={petCountry}
            onChangeText={setPetCountry}
            maxLength={80}
          />
          <Text style={styles.formFieldLabel}>Keterangan hewan</Text>
          <Text style={styles.formFieldHint}>
            Ceritakan sifat, kebiasaan, atau informasi penting lainnya.
          </Text>
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Tulis keterangan di sini (opsional)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={petDescription}
            onChangeText={setPetDescription}
            multiline
            maxLength={240}
          />
          <PetPhotoPicker uri={photoUri} onChange={setPhotoUri} />
          {formError ? <Text style={styles.formError}>{formError}</Text> : null}
          <Pressable
            style={[styles.saveButton, isSaving && { opacity: 0.6 }]}
            onPress={() => void savePet()}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color={PetCareColors.card} />
            ) : (
              <Text style={styles.buttonText}>
                {editId ? "Simpan Perubahan" : "Simpan"}
              </Text>
            )}
          </Pressable>
          <Pressable style={styles.cancelButton} onPress={resetForm}>
            <Text style={styles.cancelText}>Batal</Text>
          </Pressable>
        </View>
      ) : null}

      {isUserDataReady && deleteId && deleteOwnerId === user?.id ? (
        <View style={styles.deleteBox}>
          <Text style={styles.deleteTitle}>Hapus data hewan?</Text>
          <Text style={styles.deleteMessage}>
            Tindakan ini tidak dapat dibatalkan.
          </Text>
          {deleteError ? (
            <Text style={styles.formError}>{deleteError}</Text>
          ) : null}
          <View style={styles.deleteActions}>
            <Pressable
              style={styles.cancelDeleteButton}
              onPress={() => {
                setDeleteId(null);
                setDeleteOwnerId(null);
                setDeleteError("");
              }}
              disabled={isDeleting}
            >
              <Text style={styles.cancelDeleteText}>Batal</Text>
            </Pressable>
            <Pressable
              style={[
                styles.confirmDeleteButton,
                isDeleting && { opacity: 0.6 },
              ]}
              onPress={() => void confirmDelete()}
              disabled={isDeleting}
            >
              <Text style={styles.confirmDeleteText}>
                {isDeleting ? "Menghapus..." : "Hapus"}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {user && isUserDataReady && !isAdmin ? (
        <PetReminderSection pets={pets} />
      ) : null}
      {user && !isAdmin ? <AdminReminderInboxSection /> : null}
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={isUserDataReady ? pets : []}
        keyExtractor={(pet) => pet.id}
        renderItem={renderPet}
        ListHeaderComponent={listHeader}
        ListFooterComponent={
          <View>
            {listFooter}
            <View style={{ height: 40 }} />
          </View>
        }
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshPets()}
            tintColor={PetCareColors.secondary}
          />
        }
      />
    </SafeAreaView>
  );
}
