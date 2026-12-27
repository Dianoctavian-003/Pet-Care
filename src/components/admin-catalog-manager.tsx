import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { PetCareColors } from "@/constants/styles";
import {
  fetchCatalogPets,
  getCatalogErrorMessage,
  type CatalogPet,
  type CatalogPetInput,
} from "@/lib/catalog-pets";
import { getSupabaseClient } from "@/lib/supabase";

type Props = {
  embedded?: boolean;
};

export function AdminCatalogManager({ embedded = false }: Props) {
  const [pets, setPets] = useState<CatalogPet[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [age, setAge] = useState("");
  const [country, setCountry] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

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

  const resetForm = () => {
    setName("");
    setType("");
    setAge("");
    setCountry("");
    setDescription("");
    setEditId(null);
    setFormError("");
    setShowForm(false);
  };

  const beginEdit = (pet: CatalogPet) => {
    setName(pet.name);
    setType(pet.type);
    setAge(String(pet.age));
    setCountry(pet.country ?? "");
    setDescription(pet.description);
    setEditId(pet.id);
    setFormError("");
    setShowForm(true);
  };

  const saveCatalogPet = async () => {
    const cleanName = name.trim();
    const cleanType = type.trim();
    const parsedAge = Number(age);
    if (!cleanName || !cleanType || !age.trim()) {
      setFormError("Nama, jenis hewan, dan umur wajib diisi.");
      return;
    }
    if (!Number.isInteger(parsedAge) || parsedAge < 0) {
      setFormError("Umur harus berupa angka bulat minimal 0.");
      return;
    }

    const petValues: CatalogPetInput = {
      name: cleanName,
      type: cleanType,
      age: parsedAge,
      country: country.trim() || null,
      description: description.trim(),
    };

    setIsSaving(true);
    setFormError("");
    setError("");
    setNotice("");
    try {
      if (editId) {
        const { data, error: saveError } = await getSupabaseClient()
          .from("pet_catalog")
          .update(petValues)
          .eq("id", editId)
          .select("id");
        if (saveError) {
          throw saveError;
        }
        if (!data?.some((row) => row.id === editId)) {
          throw new Error("Katalog tidak ditemukan atau tidak dapat diperbarui.");
        }
      } else {
        const { data, error: saveError } = await getSupabaseClient()
          .from("pet_catalog")
          .insert(petValues)
          .select("id")
          .single();
        if (saveError) {
          throw saveError;
        }
        if (!data?.id) {
          throw new Error("Katalog contoh tidak berhasil ditambahkan.");
        }
      }
      const wasEditing = editId !== null;
      resetForm();
      setNotice(
        wasEditing
          ? "Katalog contoh berhasil diperbarui."
          : "Katalog contoh berhasil ditambahkan.",
      );
      await loadCatalog();
    } catch (saveError) {
      setFormError(getCatalogErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteCatalogPet = async (petId: string) => {
    setDeletingId(petId);
    setError("");
    setNotice("");
    try {
      const { data, error: deleteError } = await getSupabaseClient()
        .from("pet_catalog")
        .delete()
        .eq("id", petId)
        .select("id");
      if (deleteError) {
        throw deleteError;
      }
      if (!data?.some((row) => row.id === petId)) {
        throw new Error("Katalog tidak ditemukan atau tidak dapat dihapus.");
      }
      setPendingDeleteId(null);
      setNotice("Katalog contoh berhasil dihapus.");
      await loadCatalog();
    } catch (deleteError) {
      setError(getCatalogErrorMessage(deleteError));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <View style={embedded ? styles.embedded : styles.container}>
      <Text style={styles.eyebrow}>ADMIN GLOBAL</Text>
      <Text style={styles.title}>
        {embedded ? "Katalog Hewan" : "Kelola Katalog"}
      </Text>
      {!embedded ? (
        <Text style={styles.subtitle}>
          Perubahan berlaku untuk katalog contoh semua pengguna.
        </Text>
      ) : null}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {!showForm ? (
        <Pressable
          accessibilityRole="button"
          style={styles.primaryButton}
          onPress={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Text style={styles.primaryButtonText}>+ Tambah Katalog</Text>
        </Pressable>
      ) : (
        <View style={styles.form}>
          <Text style={styles.formTitle}>
            {editId ? "Edit Katalog" : "Tambah Katalog"}
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Nama hewan"
            placeholderTextColor={PetCareColors.textSecondary}
            value={name}
            onChangeText={setName}
            maxLength={80}
          />
          <TextInput
            style={styles.input}
            placeholder="Jenis hewan"
            placeholderTextColor={PetCareColors.textSecondary}
            value={type}
            onChangeText={setType}
            maxLength={50}
          />
          <TextInput
            style={styles.input}
            placeholder="Umur (tahun)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={age}
            onChangeText={setAge}
            keyboardType="number-pad"
          />
          <TextInput
            style={styles.input}
            placeholder="Asal (opsional)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={country}
            onChangeText={setCountry}
            maxLength={80}
          />
          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="Keterangan (opsional)"
            placeholderTextColor={PetCareColors.textSecondary}
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={240}
          />
          {formError ? <Text style={styles.error}>{formError}</Text> : null}
          <Pressable
            accessibilityRole="button"
            style={[styles.primaryButton, isSaving && styles.disabled]}
            onPress={() => void saveCatalogPet()}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color={PetCareColors.card} />
            ) : (
              <Text style={styles.primaryButtonText}>Simpan</Text>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={styles.cancelButton}
            onPress={resetForm}
            disabled={isSaving}
          >
            <Text style={styles.cancelText}>Batal</Text>
          </Pressable>
        </View>
      )}

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>Katalog Contoh</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setIsRefreshing(true);
            void loadCatalog();
          }}
          disabled={isRefreshing}
        >
          <Text style={styles.refreshText}>
            {isRefreshing ? "Memuat..." : "Muat ulang"}
          </Text>
        </Pressable>
      </View>
      {isLoading ? (
        <ActivityIndicator color={PetCareColors.secondary} />
      ) : null}
      {!isLoading && !error && pets.length === 0 ? (
        <Text style={styles.emptyText}>Belum ada katalog contoh.</Text>
      ) : null}
      {pets.map((pet) => (
        <View key={pet.id} style={styles.petCard}>
          <View style={styles.petCopy}>
            <Text style={styles.petName}>{pet.name}</Text>
            <Text style={styles.petMeta}>
              {pet.type} · {pet.age} tahun
              {pet.country ? ` · ${pet.country}` : ""}
            </Text>
            {pet.description ? (
              <Text style={styles.petDescription}>{pet.description}</Text>
            ) : null}
          </View>
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => beginEdit(pet)}
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Edit</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPendingDeleteId(pet.id)}
              style={styles.deleteButton}
            >
              <Text style={styles.deleteText}>Hapus</Text>
            </Pressable>
          </View>
          {pendingDeleteId === pet.id ? (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>
                Hapus katalog contoh {pet.name}?
              </Text>
              <View style={styles.confirmActions}>
                <Pressable
                  onPress={() => setPendingDeleteId(null)}
                  style={styles.cancelSmallButton}
                  disabled={deletingId === pet.id}
                >
                  <Text style={styles.secondaryButtonText}>Batal</Text>
                </Pressable>
                <Pressable
                  onPress={() => void deleteCatalogPet(pet.id)}
                  style={styles.deleteButton}
                  disabled={deletingId === pet.id}
                >
                  <Text style={styles.deleteText}>
                    {deletingId === pet.id ? "Menghapus..." : "Ya, hapus"}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 36,
  },
  embedded: {
    marginTop: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 20,
    backgroundColor: PetCareColors.card,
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
    fontSize: 22,
    fontWeight: "800",
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 18,
    color: PetCareColors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  primaryButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: PetCareColors.primary,
  },
  primaryButtonText: {
    color: PetCareColors.card,
    fontWeight: "700",
  },
  form: {
    marginTop: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 16,
    backgroundColor: "#FFFBFD",
  },
  formTitle: {
    marginBottom: 12,
    color: PetCareColors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
  },
  input: {
    minHeight: 44,
    marginBottom: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 11,
    backgroundColor: PetCareColors.card,
    color: PetCareColors.textPrimary,
  },
  descriptionInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  cancelButton: {
    minHeight: 42,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: PetCareColors.softPink,
  },
  cancelText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.6,
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 20,
    marginBottom: 10,
  },
  listTitle: {
    color: PetCareColors.textPrimary,
    fontSize: 17,
    fontWeight: "700",
  },
  refreshText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  petCard: {
    marginBottom: 10,
    padding: 13,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 15,
    backgroundColor: PetCareColors.card,
  },
  petCopy: {
    marginBottom: 10,
  },
  petName: {
    color: PetCareColors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  petMeta: {
    marginTop: 4,
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  petDescription: {
    marginTop: 5,
    color: PetCareColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  actions: {
    flexDirection: "row",
    gap: 8,
  },
  secondaryButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: PetCareColors.softPink,
  },
  secondaryButtonText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  deleteButton: {
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: "#FCE8E7",
  },
  deleteText: {
    color: PetCareColors.error,
    fontSize: 12,
    fontWeight: "700",
  },
  confirmBox: {
    marginTop: 10,
    padding: 11,
    borderRadius: 12,
    backgroundColor: "#FFFBFD",
  },
  confirmText: {
    color: PetCareColors.textPrimary,
    fontSize: 12,
    fontWeight: "600",
  },
  confirmActions: {
    flexDirection: "row",
    gap: 8,
    marginTop: 9,
  },
  cancelSmallButton: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  emptyText: {
    color: PetCareColors.textSecondary,
    fontSize: 13,
  },
  notice: {
    marginVertical: 10,
    padding: 10,
    borderRadius: 11,
    backgroundColor: PetCareColors.successBackground,
    color: PetCareColors.success,
    fontSize: 13,
  },
  error: {
    marginVertical: 10,
    padding: 10,
    borderRadius: 11,
    backgroundColor: PetCareColors.errorBackground,
    color: PetCareColors.error,
    fontSize: 13,
    lineHeight: 18,
  },
});
