import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { AdminCatalogManager } from "@/components/admin-catalog-manager";
import { PetCareColors } from "@/constants/styles";
import {
  adminReminderKinds,
  createAdminReminder,
  fetchAdminPets,
  fetchVisibleAdminReminders,
  getAdminReminderErrorMessage,
  parseAdminReminderDateTime,
  type AdminPet,
  type AdminReminder,
  type AdminReminderKind,
  type AdminReminderTargetMode,
} from "@/lib/admin-reminders";

function reminderStatusLabel(status: AdminReminder["status"]): string {
  switch (status) {
    case "pending":
      return "Menunggu jadwal";
    case "processing":
      return "Sedang dikirim";
    case "sent":
      return "Push dikirim";
    case "failed":
      return "Push gagal";
  }
}

function AdminReminderCard({ reminder }: { reminder: AdminReminder }) {
  return (
    <View style={styles.reminderCard}>
      <View style={styles.reminderHeading}>
        <Text style={styles.reminderTitle}>{reminder.title}</Text>
        <Text style={styles.reminderStatus}>
          {reminder.status === "sent" && reminder.last_error
            ? "Push terkirim sebagian"
            : reminderStatusLabel(reminder.status)}
        </Text>
      </View>
      <Text style={styles.reminderMeta}>
        {reminder.care_kind} · {new Date(reminder.scheduled_at).toLocaleString()}
      </Text>
      <Text style={styles.reminderMeta}>
        {reminder.target_mode === "all"
          ? "Semua hewan terdaftar"
          : "Hewan tertentu"}
      </Text>
      {reminder.last_error ? (
        <Text style={styles.reminderError}>{reminder.last_error}</Text>
      ) : null}
    </View>
  );
}

export function AdminHomeSections({ userId }: { userId: string }) {
  const [pets, setPets] = useState<AdminPet[]>([]);
  const [reminders, setReminders] = useState<AdminReminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [targetMode, setTargetMode] =
    useState<AdminReminderTargetMode>("all");
  const [selectedPetIds, setSelectedPetIds] = useState<string[]>([]);
  const [careKind, setCareKind] = useState<AdminReminderKind>("Vaksin");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  const loadAdminData = useCallback(async () => {
    setError("");
    try {
      const [loadedPets, loadedReminders] = await Promise.all([
        fetchAdminPets(),
        fetchVisibleAdminReminders(),
      ]);
      setPets(loadedPets);
      setReminders(loadedReminders);
    } catch (loadError) {
      setError(getAdminReminderErrorMessage(loadError));
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    void Promise.all([fetchAdminPets(), fetchVisibleAdminReminders()])
      .then(([loadedPets, loadedReminders]) => {
        if (isMounted) {
          setPets(loadedPets);
          setReminders(loadedReminders);
        }
      })
      .catch((loadError: unknown) => {
        if (isMounted) {
          setError(getAdminReminderErrorMessage(loadError));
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

  const togglePet = (petId: string) => {
    setSelectedPetIds((current) =>
      current.includes(petId)
        ? current.filter((selectedId) => selectedId !== petId)
        : [...current, petId],
    );
  };

  const resetForm = () => {
    setTitle("");
    setDate("");
    setTime("");
    setTargetMode("all");
    setSelectedPetIds([]);
    setCareKind("Vaksin");
    setFormError("");
    setShowForm(false);
  };

  const saveReminder = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setFormError("Judul atau keterangan pengingat wajib diisi.");
      return;
    }
    if (targetMode === "selected" && selectedPetIds.length === 0) {
      setFormError("Pilih minimal satu hewan untuk target tertentu.");
      return;
    }

    const scheduledAt = parseAdminReminderDateTime(date, time);
    if (scheduledAt === null) {
      setFormError("Isi tanggal YYYY-MM-DD dan jam HH:mm dengan benar.");
      return;
    }
    if (scheduledAt <= Date.now()) {
      setFormError("Tanggal dan jam pengingat harus berada di masa depan.");
      return;
    }

    setIsSaving(true);
    setFormError("");
    setError("");
    setNotice("");
    try {
      await createAdminReminder({
        title: cleanTitle,
        careKind,
        scheduledAt: new Date(scheduledAt).toISOString(),
        targetMode,
        petIds: targetMode === "selected" ? selectedPetIds : [],
      });
      resetForm();
      setNotice("Pengingat umum berhasil dibuat dan akan diproses sesuai jadwal.");
      await loadAdminData();
    } catch (saveError) {
      setFormError(getAdminReminderErrorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View>
      <View style={styles.adminIntro}>
        <Text style={styles.eyebrow}>ADMIN GLOBAL</Text>
        <Text style={styles.adminTitle}>Beranda Admin</Text>
        <Text style={styles.subtitle}>
          Pantau hewan terdaftar, katalog contoh, dan pengingat umum.
        </Text>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHeading}>
          <View style={styles.sectionCopy}>
            <Text style={styles.sectionTitle}>Hewan Terdaftar</Text>
            <Text style={styles.subtitle}>
              Data pribadi hanya dapat dilihat; admin tidak mengubah atau
              menghapus hewan milik pengguna lain.
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setIsRefreshing(true);
              void loadAdminData();
            }}
            disabled={isRefreshing}
          >
            <Text style={styles.refreshText}>
              {isRefreshing ? "Memuat..." : "Muat ulang"}
            </Text>
          </Pressable>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {isLoading ? (
          <ActivityIndicator
            color={PetCareColors.secondary}
            style={styles.loader}
          />
        ) : null}
        {!isLoading && !error && pets.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada hewan yang terdaftar.</Text>
        ) : null}
        {pets.map((pet) => (
          <View key={pet.id} style={styles.petCard}>
            <Text style={styles.petName}>{pet.name}</Text>
            <Text style={styles.petMeta}>
              {pet.type} · {pet.age} tahun
              {pet.country ? ` · ${pet.country}` : ""}
            </Text>
            <Text style={styles.ownerName}>
              Pemilik: {pet.owner_name}
              {pet.user_id === userId ? " (Anda)" : ""}
            </Text>
            {pet.description ? (
              <Text style={styles.petDescription}>{pet.description}</Text>
            ) : null}
          </View>
        ))}
      </View>

      <AdminCatalogManager embedded />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pengingat Perawatan</Text>
        <Text style={styles.subtitle}>
          Buat pengingat umum untuk semua hewan atau target pilihan.
        </Text>
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
        {!showForm ? (
          <Pressable
            accessibilityRole="button"
            style={styles.primaryButton}
            onPress={() => {
              setFormError("");
              setNotice("");
              setShowForm(true);
            }}
          >
            <Text style={styles.primaryButtonText}>+ Buat Pengingat Umum</Text>
          </Pressable>
        ) : (
          <View style={styles.form}>
            <Text style={styles.label}>Target pengingat</Text>
            <View style={styles.choiceRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: targetMode === "all" }}
                style={[
                  styles.choice,
                  targetMode === "all" && styles.selectedChoice,
                ]}
                onPress={() => {
                  setTargetMode("all");
                  setSelectedPetIds([]);
                }}
              >
                <Text
                  style={[
                    styles.choiceText,
                    targetMode === "all" && styles.selectedChoiceText,
                  ]}
                >
                  Semua hewan
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: targetMode === "selected" }}
                style={[
                  styles.choice,
                  targetMode === "selected" && styles.selectedChoice,
                ]}
                onPress={() => setTargetMode("selected")}
              >
                <Text
                  style={[
                    styles.choiceText,
                    targetMode === "selected" && styles.selectedChoiceText,
                  ]}
                >
                  Hewan tertentu
                </Text>
              </Pressable>
            </View>

            {targetMode === "selected" ? (
              <View>
                <Text style={styles.label}>Pilih satu atau beberapa hewan</Text>
                {pets.map((pet) => {
                  const selected = selectedPetIds.includes(pet.id);
                  return (
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: selected }}
                      key={pet.id}
                      style={[
                        styles.targetPet,
                        selected && styles.targetPetSelected,
                      ]}
                      onPress={() => togglePet(pet.id)}
                    >
                      <View style={styles.targetCopy}>
                        <Text style={styles.petName}>{pet.name}</Text>
                        <Text style={styles.ownerName}>
                          {pet.type} · Pemilik: {pet.owner_name}
                        </Text>
                      </View>
                      <Text style={styles.checkMark}>
                        {selected ? "Dipilih" : "Pilih"}
                      </Text>
                    </Pressable>
                  );
                })}
                {!isLoading && pets.length === 0 ? (
                  <Text style={styles.emptyText}>
                    Belum ada hewan yang dapat dipilih.
                  </Text>
                ) : null}
              </View>
            ) : null}

            <Text style={styles.label}>Jenis perawatan</Text>
            <View style={styles.choiceRow}>
              {adminReminderKinds.map((kind) => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: careKind === kind }}
                  key={kind}
                  style={[
                    styles.choice,
                    careKind === kind && styles.selectedChoice,
                  ]}
                  onPress={() => setCareKind(kind)}
                >
                  <Text
                    style={[
                      styles.choiceText,
                      careKind === kind && styles.selectedChoiceText,
                    ]}
                  >
                    {kind}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.label}>Judul atau keterangan</Text>
            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Contoh: Jadwal vaksin rabies"
              placeholderTextColor={PetCareColors.textSecondary}
              value={title}
              onChangeText={setTitle}
              maxLength={120}
              multiline
            />
            <View style={styles.dateTimeRow}>
              <View style={styles.dateField}>
                <Text style={styles.label}>Tanggal</Text>
                <TextInput
                  style={styles.input}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={PetCareColors.textSecondary}
                  value={date}
                  onChangeText={setDate}
                  maxLength={10}
                  accessibilityLabel="Tanggal pengingat, format tahun-bulan-hari"
                />
                <Text style={styles.hint}>Format YYYY-MM-DD</Text>
              </View>
              <View style={styles.timeField}>
                <Text style={styles.label}>Jam</Text>
                <TextInput
                  style={styles.input}
                  placeholder="17:30"
                  placeholderTextColor={PetCareColors.textSecondary}
                  value={time}
                  onChangeText={setTime}
                  maxLength={5}
                  accessibilityLabel="Jam pengingat, format 24 jam"
                />
                <Text style={styles.hint}>Format 24 jam</Text>
              </View>
            </View>
            {formError ? <Text style={styles.error}>{formError}</Text> : null}
            <Pressable
              accessibilityRole="button"
              style={[styles.primaryButton, isSaving && styles.disabled]}
              onPress={() => void saveReminder()}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator color={PetCareColors.card} />
              ) : (
                <Text style={styles.primaryButtonText}>Simpan Pengingat</Text>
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
          <Text style={styles.listTitle}>Pengingat Umum</Text>
          <Text style={styles.countText}>{reminders.length}</Text>
        </View>
        {isLoading && reminders.length === 0 ? (
          <ActivityIndicator color={PetCareColors.secondary} />
        ) : null}
        {!isLoading && !error && reminders.length === 0 ? (
          <Text style={styles.emptyText}>Belum ada pengingat umum.</Text>
        ) : null}
        {reminders.map((reminder) => (
          <AdminReminderCard key={reminder.id} reminder={reminder} />
        ))}
      </View>
    </View>
  );
}

export function AdminReminderInboxSection() {
  const [reminders, setReminders] = useState<AdminReminder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReminders = useCallback(async () => {
    setError("");
    try {
      setReminders(await fetchVisibleAdminReminders());
    } catch (loadError) {
      setError(getAdminReminderErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    void fetchVisibleAdminReminders()
      .then((data) => {
        if (isMounted) {
          setReminders(data);
        }
      })
      .catch((loadError: unknown) => {
        if (isMounted) {
          setError(getAdminReminderErrorMessage(loadError));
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

  if (isLoading && reminders.length === 0 && !error) {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Pengingat Umum</Text>
        <ActivityIndicator
          color={PetCareColors.secondary}
          style={styles.loader}
        />
      </View>
    );
  }
  if (!error && reminders.length === 0) {
    return null;
  }

  return (
    <View style={styles.section}>
      <View style={styles.listHeader}>
        <Text style={styles.sectionTitle}>Pengingat Umum</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void loadReminders()}
          disabled={isLoading}
        >
          <Text style={styles.refreshText}>
            {isLoading ? "Memuat..." : "Muat ulang"}
          </Text>
        </Pressable>
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {reminders.map((reminder) => (
        <View key={reminder.id} style={styles.reminderCard}>
          <Text style={styles.reminderTitle}>
            {reminder.care_kind} · {reminder.title}
          </Text>
          <Text style={styles.reminderMeta}>
            {new Date(reminder.scheduled_at).toLocaleString()}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  adminIntro: {
    marginTop: 8,
    marginBottom: 18,
  },
  eyebrow: {
    color: PetCareColors.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  adminTitle: {
    marginTop: 4,
    color: PetCareColors.textPrimary,
    fontSize: 24,
    fontWeight: "800",
  },
  section: {
    marginTop: 18,
    padding: 17,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 19,
    backgroundColor: PetCareColors.card,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  sectionCopy: {
    flex: 1,
  },
  sectionTitle: {
    color: PetCareColors.textPrimary,
    fontSize: 18,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  refreshText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  petCard: {
    marginTop: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 14,
    backgroundColor: "#FFFBFD",
  },
  petName: {
    color: PetCareColors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  petMeta: {
    marginTop: 3,
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  ownerName: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 12,
  },
  petDescription: {
    marginTop: 6,
    color: PetCareColors.textSecondary,
    fontSize: 12,
    lineHeight: 17,
  },
  loader: {
    marginVertical: 16,
  },
  emptyText: {
    marginTop: 10,
    color: PetCareColors.textSecondary,
    fontSize: 13,
  },
  error: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: PetCareColors.errorBackground,
    color: PetCareColors.error,
    fontSize: 12,
    lineHeight: 18,
  },
  notice: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: PetCareColors.successBackground,
    color: PetCareColors.success,
    fontSize: 12,
  },
  primaryButton: {
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingHorizontal: 14,
    borderRadius: 13,
    backgroundColor: PetCareColors.primary,
  },
  primaryButtonText: {
    color: PetCareColors.card,
    fontSize: 13,
    fontWeight: "700",
  },
  form: {
    marginTop: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 15,
    backgroundColor: "#FFFBFD",
  },
  label: {
    marginTop: 11,
    marginBottom: 7,
    color: PetCareColors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  choiceRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  choice: {
    minHeight: 35,
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 18,
    backgroundColor: PetCareColors.softPink,
  },
  selectedChoice: {
    backgroundColor: PetCareColors.secondary,
  },
  choiceText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "600",
  },
  selectedChoiceText: {
    color: PetCareColors.card,
  },
  targetPet: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 7,
    padding: 10,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    backgroundColor: PetCareColors.card,
  },
  targetPetSelected: {
    borderColor: PetCareColors.primary,
    backgroundColor: PetCareColors.softPink,
  },
  targetCopy: {
    flex: 1,
  },
  checkMark: {
    marginLeft: 8,
    color: PetCareColors.secondary,
    fontSize: 11,
    fontWeight: "700",
  },
  input: {
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 10,
    backgroundColor: PetCareColors.card,
    color: PetCareColors.textPrimary,
    fontSize: 13,
  },
  descriptionInput: {
    minHeight: 64,
    textAlignVertical: "top",
  },
  dateTimeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  dateField: {
    flex: 1,
    minWidth: 0,
  },
  timeField: {
    width: 104,
  },
  hint: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 10,
  },
  cancelButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    borderRadius: 11,
    backgroundColor: PetCareColors.softPink,
  },
  cancelText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.6,
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
    marginBottom: 8,
  },
  listTitle: {
    color: PetCareColors.textPrimary,
    fontSize: 15,
    fontWeight: "700",
  },
  countText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },
  reminderCard: {
    marginTop: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 13,
    backgroundColor: "#FFFBFD",
  },
  reminderHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  reminderTitle: {
    flex: 1,
    color: PetCareColors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },
  reminderStatus: {
    color: PetCareColors.secondary,
    fontSize: 10,
    fontWeight: "700",
  },
  reminderMeta: {
    marginTop: 5,
    color: PetCareColors.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  reminderError: {
    marginTop: 5,
    color: PetCareColors.error,
    fontSize: 11,
    lineHeight: 16,
  },
});
