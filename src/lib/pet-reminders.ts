import { Platform } from "react-native";

export const petReminderKinds = ["Vaksin", "Obat", "Grooming"] as const;

export type PetReminderKind = (typeof petReminderKinds)[number];

export interface PetReminder {
  id: string;
  petId: string;
  petName: string;
  kind: PetReminderKind;
  scheduledAt: number;
}

type NewPetReminder = Omit<PetReminder, "id">;
type PetReminderContent = Pick<PetReminder, "petId" | "petName" | "kind">;

const browserReminderStorageKey = "pet-care-local-reminders";
const maximumBrowserTimerDelay = 2_147_483_647;
const browserTimers = new Map<string, ReturnType<typeof setTimeout>>();
let nativeNotificationHandlerConfigured = false;

function isReminderKind(value: unknown): value is PetReminderKind {
  return petReminderKinds.some((kind) => kind === value);
}

function isPetReminder(value: unknown): value is PetReminder {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const reminder = value as Record<string, unknown>;
  return (
    typeof reminder.id === "string" &&
    typeof reminder.petId === "string" &&
    typeof reminder.petName === "string" &&
    isReminderKind(reminder.kind) &&
    typeof reminder.scheduledAt === "number" &&
    Number.isFinite(reminder.scheduledAt)
  );
}

function readBrowserReminders(): PetReminder[] {
  const storedValue = window.localStorage.getItem(browserReminderStorageKey);
  if (storedValue === null) {
    return [];
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(storedValue);
  } catch {
    throw new Error("Data pengingat lokal tidak dapat dibaca.");
  }

  if (!Array.isArray(parsedValue) || !parsedValue.every(isPetReminder)) {
    throw new Error("Format data pengingat lokal tidak valid.");
  }
  return parsedValue;
}

function writeBrowserReminders(reminders: PetReminder[]) {
  window.localStorage.setItem(
    browserReminderStorageKey,
    JSON.stringify(reminders),
  );
}

function dispatchBrowserReminderError(error: unknown) {
  const message =
    error instanceof Error ? error.message : "Notifikasi browser gagal dikirim.";
  window.dispatchEvent(
    new CustomEvent("pet-care-reminder-error", { detail: message }),
  );
}

function clearBrowserReminderTimer(reminderId: string) {
  const timer = browserTimers.get(reminderId);
  if (timer !== undefined) {
    clearTimeout(timer);
    browserTimers.delete(reminderId);
  }
}

function armBrowserReminder(reminder: PetReminder) {
  clearBrowserReminderTimer(reminder.id);

  const delay = Math.max(0, reminder.scheduledAt - Date.now());
  const timer = setTimeout(() => {
    if (Date.now() < reminder.scheduledAt) {
      armBrowserReminder(reminder);
      return;
    }

    try {
      if (window.Notification.permission !== "granted") {
        throw new Error(
          "Izin notifikasi browser tidak aktif. Aktifkan izin situs untuk menerima pengingat.",
        );
      }

      new window.Notification(`Pengingat ${reminder.kind}`, {
        body: `Saatnya merawat ${reminder.petName}.`,
      });
    } catch (error) {
      dispatchBrowserReminderError(error);
    }

    try {
      writeBrowserReminders(
        readBrowserReminders().filter((item) => item.id !== reminder.id),
      );
    } catch (error) {
      dispatchBrowserReminderError(error);
    }
    browserTimers.delete(reminder.id);
  }, Math.min(delay, maximumBrowserTimerDelay));

  browserTimers.set(reminder.id, timer);
}

async function getNativeNotifications() {
  const notifications = await import("expo-notifications");
  if (!nativeNotificationHandlerConfigured) {
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: true,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    nativeNotificationHandlerConfigured = true;
  }
  return notifications;
}

async function prepareNativeNotifications() {
  const notifications = await getNativeNotifications();
  if (Platform.OS === "android") {
    await notifications.setNotificationChannelAsync("pet-care-reminders", {
      name: "Pengingat perawatan hewan",
      importance: notifications.AndroidImportance.DEFAULT,
    });
  }

  const existingPermissions = await notifications.getPermissionsAsync();
  const permissions =
    existingPermissions.granted ||
    (await notifications.requestPermissionsAsync()).granted;
  if (!permissions) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  return notifications;
}

function getNativeReminder(
  notification: Awaited<
    ReturnType<
      (typeof import("expo-notifications"))["getAllScheduledNotificationsAsync"]
    >
  >[number],
): PetReminder | null {
  const data = notification.content.data;
  if (typeof data !== "object" || data === null) {
    return null;
  }

  const reminderData = data as Record<string, unknown>;
  const reminder = {
    id: notification.identifier,
    petId: reminderData.petId,
    petName: reminderData.petName,
    kind: reminderData.kind,
    scheduledAt: reminderData.scheduledAt,
  };
  return isPetReminder(reminder) ? reminder : null;
}

export async function showPetReminderNow(
  reminder: PetReminderContent,
): Promise<void> {
  if (Platform.OS === "web") {
    if (!("Notification" in window)) {
      throw new Error("Browser ini tidak mendukung notifikasi.");
    }
    let permission = window.Notification.permission;
    if (permission !== "granted") {
      permission = await window.Notification.requestPermission();
    }
    if (permission !== "granted") {
      throw new Error("Izin notifikasi browser belum diberikan.");
    }

    new window.Notification(`Tes pengingat ${reminder.kind}`, {
      body: `Notifikasi lokal untuk ${reminder.petName}.`,
      data: { petId: reminder.petId },
    });
    return;
  }

  const notifications = await prepareNativeNotifications();
  await notifications.scheduleNotificationAsync({
    content: {
      title: `Tes pengingat ${reminder.kind}`,
      body: `Notifikasi lokal untuk ${reminder.petName}.`,
      data: { petId: reminder.petId },
    },
    trigger: null,
  });
}

export async function getScheduledPetReminders(): Promise<PetReminder[]> {
  if (Platform.OS === "web") {
    const reminders = readBrowserReminders();
    if (window.Notification?.permission === "granted") {
      reminders.forEach(armBrowserReminder);
    }
    return reminders.sort((a, b) => a.scheduledAt - b.scheduledAt);
  }

  const notifications = await getNativeNotifications();
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  return scheduled
    .map(getNativeReminder)
    .filter((reminder): reminder is PetReminder => reminder !== null)
    .sort((a, b) => a.scheduledAt - b.scheduledAt);
}

export async function schedulePetReminder(
  reminder: NewPetReminder,
): Promise<PetReminder> {
  if (reminder.scheduledAt <= Date.now()) {
    throw new Error("Waktu pengingat harus berada di masa depan.");
  }

  if (Platform.OS === "web") {
    if (!("Notification" in window)) {
      throw new Error("Browser ini tidak mendukung notifikasi.");
    }
    let permission = window.Notification.permission;
    if (permission !== "granted") {
      permission = await window.Notification.requestPermission();
    }
    if (permission !== "granted") {
      throw new Error("Izin notifikasi browser belum diberikan.");
    }

    const newReminder: PetReminder = {
      ...reminder,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    };
    const currentReminders = readBrowserReminders();
    writeBrowserReminders([...currentReminders, newReminder]);
    armBrowserReminder(newReminder);
    return newReminder;
  }

  const notifications = await prepareNativeNotifications();

  const identifier = await notifications.scheduleNotificationAsync({
    content: {
      title: `Pengingat ${reminder.kind}`,
      body: `Saatnya merawat ${reminder.petName}.`,
      data: {
        petId: reminder.petId,
        petName: reminder.petName,
        kind: reminder.kind,
        scheduledAt: reminder.scheduledAt,
      },
    },
    trigger: {
      type: notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(reminder.scheduledAt),
      ...(Platform.OS === "android"
        ? { channelId: "pet-care-reminders" }
        : {}),
    },
  });

  return { ...reminder, id: identifier };
}

export async function cancelPetReminder(reminderId: string): Promise<void> {
  if (Platform.OS === "web") {
    clearBrowserReminderTimer(reminderId);
    writeBrowserReminders(
      readBrowserReminders().filter((reminder) => reminder.id !== reminderId),
    );
    return;
  }

  const notifications = await getNativeNotifications();
  await notifications.cancelScheduledNotificationAsync(reminderId);
}

export async function cancelPetRemindersForPet(petId: string): Promise<void> {
  const reminders = await getScheduledPetReminders();
  const petReminders = reminders.filter((reminder) => reminder.petId === petId);
  const failures: string[] = [];

  for (const reminder of petReminders) {
    try {
      await cancelPetReminder(reminder.id);
    } catch (error) {
      failures.push(
        error instanceof Error
          ? error.message
          : "Pengingat tidak dapat dibatalkan.",
      );
    }
  }

  if (failures.length > 0) {
    throw new Error(failures.join(" "));
  }
}
