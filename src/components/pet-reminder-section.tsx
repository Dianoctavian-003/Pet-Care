import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  cancelPetReminder,
  getScheduledPetReminders,
  petReminderKinds,
  schedulePetReminder,
  showPetReminderNow,
  type PetReminder,
  type PetReminderKind,
} from "@/lib/pet-reminders";
import { PetCareColors } from "@/constants/styles";

type PetOption = {
  id: string;
  name: string;
};

type Props = {
  pets: PetOption[];
  petId?: string;
};

function parseReminderDateTime(
  dateValue: string,
  timeValue: string,
): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateValue.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(timeValue.trim());
  if (!dateMatch || !timeMatch) {
    return null;
  }

  const [, yearText, monthText, dayText] = dateMatch;
  const [, hourText, minuteText] = timeMatch;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const scheduledDate = new Date(year, month - 1, day, hour, minute);

  if (
    scheduledDate.getFullYear() !== year ||
    scheduledDate.getMonth() !== month - 1 ||
    scheduledDate.getDate() !== day ||
    scheduledDate.getHours() !== hour ||
    scheduledDate.getMinutes() !== minute
  ) {
    return null;
  }
  return scheduledDate.getTime();
}

export function PetReminderSection({ pets, petId }: Props) {
  const [reminders, setReminders] = useState<PetReminder[]>([]);
  const [selectedPetId, setSelectedPetId] = useState("");
  const [selectedKind, setSelectedKind] = useState<PetReminderKind>("Vaksin");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const availablePets = petId
    ? pets.filter((pet) => pet.id === petId)
    : pets;
  const visibleReminders = petId
    ? reminders.filter((reminder) => reminder.petId === petId)
    : reminders;
  const activeSelectedPetId = availablePets.some(
    (pet) => pet.id === selectedPetId,
  )
    ? selectedPetId
    : availablePets[0]?.id ?? "";

  useEffect(() => {
    let isMounted = true;
    void getScheduledPetReminders()
      .then((scheduledReminders) => {
        if (isMounted) {
          setReminders(scheduledReminders);
        }
      })
      .catch((loadError: unknown) => {
        if (isMounted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Gagal memuat pengingat.",
          );
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    const handleBrowserReminderError = (event: Event) => {
      const message = (event as CustomEvent<string>).detail;
      if (isMounted && message) {
        setError(message);
      }
    };
    if (Platform.OS === "web") {
      window.addEventListener(
        "pet-care-reminder-error",
        handleBrowserReminderError,
      );
    }

    return () => {
      isMounted = false;
      if (Platform.OS === "web") {
        window.removeEventListener(
          "pet-care-reminder-error",
          handleBrowserReminderError,
        );
      }
    };
  }, []);

  const addReminder = async () => {
    const selectedPet = availablePets.find(
      (pet) => pet.id === activeSelectedPetId,
    );
    if (!selectedPet) {
      setError("Pilih hewan untuk pengingat ini.");
      return;
    }

    const scheduledAt = parseReminderDateTime(date, time);
    if (scheduledAt === null) {
      setError("Isi tanggal YYYY-MM-DD dan jam HH:mm dengan benar.");
      return;
    }
    if (scheduledAt <= Date.now()) {
      setError("Tanggal dan jam pengingat harus berada di masa depan.");
      return;
    }

    setIsSaving(true);
    setError("");
    setNotice("");
    try {
      const reminder = await schedulePetReminder({
        petId: selectedPet.id,
        petName: selectedPet.name,
        kind: selectedKind,
        scheduledAt,
      });
      setReminders((current) =>
        [...current, reminder].sort((a, b) => a.scheduledAt - b.scheduledAt),
      );
      setDate("");
      setTime("");
      setShowForm(false);
      setNotice(`Pengingat ${selectedKind} untuk ${selectedPet.name} dibuat.`);
    } catch (scheduleError) {
      setError(
        scheduleError instanceof Error
          ? scheduleError.message
          : "Gagal membuat pengingat.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const removeReminder = async (reminder: PetReminder) => {
    setRemovingId(reminder.id);
    setError("");
    try {
      await cancelPetReminder(reminder.id);
      setReminders((current) =>
        current.filter((item) => item.id !== reminder.id),
      );
      setNotice("Pengingat berhasil dibatalkan.");
    } catch (cancelError) {
      setError(
        cancelError instanceof Error
          ? cancelError.message
          : "Gagal membatalkan pengingat.",
      );
    } finally {
      setRemovingId(null);
    }
  };

  const sendTestNotification = async () => {
    const selectedPet =
      availablePets.find((pet) => pet.id === activeSelectedPetId) ??
      availablePets[0];
    if (!selectedPet) {
      setError("Tambahkan hewan sebelum mengirim notifikasi uji.");
      return;
    }

    setIsSendingTest(true);
    setError("");
    setNotice("");
    try {
      await showPetReminderNow({
        petId: selectedPet.id,
        petName: selectedPet.name,
        kind: selectedKind,
      });
      setNotice(`Notifikasi uji untuk ${selectedPet.name} dikirim.`);
    } catch (sendError) {
      setError(
        sendError instanceof Error
          ? sendError.message
          : "Gagal mengirim notifikasi uji.",
      );
    } finally {
      setIsSendingTest(false);
    }
  };

  return (
    <View style={styles.section}>
      <Text style={styles.title}>Pengingat Perawatan</Text>
      <Text style={styles.subtitle}>
        Atur pengingat sekali untuk vaksin, obat, atau grooming hewan.
      </Text>
      {Platform.OS === "web" ? (
        <Text style={styles.webNote}>
          Di web, halaman ini harus tetap terbuka sampai waktu pengingat.
        </Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}

      {availablePets.length > 0 ? (
        <Pressable
          style={[styles.testButton, isSendingTest && styles.disabled]}
          onPress={() => void sendTestNotification()}
          disabled={isSendingTest}
        >
          {isSendingTest ? (
            <ActivityIndicator color={PetCareColors.secondary} />
          ) : (
            <Text style={styles.testButtonText}>Kirim notifikasi uji</Text>
          )}
        </Pressable>
      ) : null}

      {availablePets.length === 0 ? (
        <Text style={styles.emptyText}>
          Tambahkan hewan di bagian Hewan Saya sebelum membuat pengingat.
        </Text>
      ) : !showForm ? (
        <Pressable
          style={styles.addButton}
          onPress={() => {
            setError("");
            setNotice("");
            setShowForm(true);
          }}
        >
          <Text style={styles.addButtonText}>+ Tambah jadwal pengingat</Text>
        </Pressable>
      ) : (
        <View style={styles.form}>
          <Text style={styles.label}>Pilih hewan</Text>
          <View style={styles.choices}>
            {availablePets.map((pet) => (
              <Pressable
                key={pet.id}
                style={[
                  styles.choice,
                  activeSelectedPetId === pet.id && styles.selectedChoice,
                ]}
                onPress={() => setSelectedPetId(pet.id)}
              >
                <Text
                  style={[
                    styles.choiceText,
                    activeSelectedPetId === pet.id && styles.selectedChoiceText,
                  ]}
                >
                  {pet.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Jenis perawatan</Text>
          <View style={styles.choices}>
            {petReminderKinds.map((kind) => (
              <Pressable
                key={kind}
                style={[
                  styles.choice,
                  selectedKind === kind && styles.selectedChoice,
                ]}
                onPress={() => setSelectedKind(kind)}
              >
                <Text
                  style={[
                    styles.choiceText,
                    selectedKind === kind && styles.selectedChoiceText,
                  ]}
                >
                  {kind}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>
            Kapan notifikasi harus muncul?
          </Text>
          <View style={styles.dateTimeRow}>
            <View style={[styles.dateTimeField, styles.dateInput]}>
              <Text style={styles.inputLabel}>Tanggal pengingat</Text>
              <TextInput
                style={styles.input}
                placeholder="2026-12-15"
                placeholderTextColor="#806A74"
                value={date}
                onChangeText={setDate}
                maxLength={10}
                accessibilityLabel="Tanggal pengingat, format tahun-bulan-hari"
              />
              <Text style={styles.inputHint}>Format: YYYY-MM-DD</Text>
            </View>
            <View style={[styles.dateTimeField, styles.timeInput]}>
              <Text style={styles.inputLabel}>Jam</Text>
              <TextInput
                style={styles.input}
                placeholder="17:30"
                placeholderTextColor="#806A74"
                value={time}
                onChangeText={setTime}
                maxLength={5}
                accessibilityLabel="Jam pengingat, format jam dan menit"
              />
              <Text style={styles.inputHint}>Format 24 jam</Text>
            </View>
          </View>
          <Pressable
            style={[styles.addButton, isSaving && styles.disabled]}
            onPress={() => void addReminder()}
            disabled={isSaving}
          >
            {isSaving ? (
              <ActivityIndicator color={PetCareColors.card} />
            ) : (
              <Text style={styles.addButtonText}>Buat pengingat</Text>
            )}
          </Pressable>
          <Pressable
            style={styles.cancelFormButton}
            onPress={() => {
              setShowForm(false);
              setError("");
            }}
            disabled={isSaving}
          >
            <Text style={styles.cancelFormText}>Batal</Text>
          </Pressable>
        </View>
      )}

      <Text style={styles.listTitle}>Pengingat terjadwal</Text>
      {isLoading ? (
        <ActivityIndicator color={PetCareColors.secondary} style={styles.loading} />
      ) : null}
      {!isLoading && visibleReminders.length === 0 ? (
        <Text style={styles.emptyText}>Belum ada pengingat aktif.</Text>
      ) : null}
      {visibleReminders.map((reminder) => (
        <View key={reminder.id} style={styles.reminderCard}>
          <View style={styles.reminderDetails}>
            <Text style={styles.reminderName}>
              {reminder.kind} · {reminder.petName}
            </Text>
            <Text style={styles.reminderDate}>
              {new Date(reminder.scheduledAt).toLocaleString()}
            </Text>
          </View>
          <Pressable
            style={styles.cancelReminderButton}
            onPress={() => void removeReminder(reminder)}
            disabled={removingId === reminder.id}
          >
            <Text style={styles.cancelReminderText}>
              {removingId === reminder.id ? "..." : "Batal"}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 20,
    backgroundColor: PetCareColors.card,
  },
  title: {
    color: PetCareColors.secondary,
    fontSize: 21,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  webNote: {
    marginTop: 10,
    padding: 10,
    borderRadius: 9,
    backgroundColor: "#FFF3D6",
    color: "#75520A",
    fontSize: 12,
    lineHeight: 18,
  },
  label: {
    marginTop: 14,
    marginBottom: 7,
    color: PetCareColors.textPrimary,
    fontSize: 13,
    fontWeight: "700",
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choice: {
    paddingVertical: 8,
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: PetCareColors.softPink,
  },
  selectedChoice: {
    backgroundColor: PetCareColors.secondary,
  },
  choiceText: {
    color: PetCareColors.secondary,
    fontSize: 13,
    fontWeight: "600",
  },
  selectedChoiceText: {
    color: PetCareColors.card,
  },
  dateTimeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  dateTimeField: {
    gap: 5,
  },
  input: {
    width: "100%",
    minHeight: 44,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 9,
    backgroundColor: PetCareColors.card,
    color: PetCareColors.textPrimary,
    fontSize: 14,
  },
  form: {
    marginTop: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: PetCareColors.card,
  },
  dateInput: {
    flex: 1,
    minWidth: 0,
  },
  timeInput: {
    width: 112,
  },
  inputLabel: {
    color: PetCareColors.textPrimary,
    fontSize: 12,
    fontWeight: "700",
  },
  inputHint: {
    color: PetCareColors.textSecondary,
    fontSize: 11,
  },
  error: {
    marginTop: 8,
    padding: 10,
    borderRadius: 9,
    backgroundColor: PetCareColors.errorBackground,
    color: PetCareColors.error,
    lineHeight: 20,
  },
  notice: {
    marginTop: 8,
    padding: 10,
    borderRadius: 9,
    backgroundColor: PetCareColors.successBackground,
    color: PetCareColors.success,
  },
  addButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: PetCareColors.secondary,
  },
  addButtonText: {
    color: PetCareColors.card,
    fontWeight: "700",
  },
  testButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    backgroundColor: PetCareColors.card,
  },
  testButtonText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  cancelFormButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: PetCareColors.softPink,
  },
  cancelFormText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  disabled: {
    opacity: 0.6,
  },
  listTitle: {
    marginTop: 22,
    marginBottom: 10,
    color: PetCareColors.textPrimary,
    fontSize: 16,
    fontWeight: "700",
  },
  loading: {
    marginVertical: 16,
  },
  emptyText: {
    marginTop: 12,
    color: PetCareColors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  reminderCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: PetCareColors.card,
  },
  reminderDetails: {
    flex: 1,
    minWidth: 0,
  },
  reminderName: {
    color: PetCareColors.textPrimary,
    fontWeight: "700",
  },
  reminderDate: {
    marginTop: 4,
    color: PetCareColors.textSecondary,
    fontSize: 12,
  },
  cancelReminderButton: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: PetCareColors.softPink,
  },
  cancelReminderText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
});
