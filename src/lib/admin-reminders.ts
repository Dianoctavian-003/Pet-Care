import { getSupabaseClient } from "@/lib/supabase";

export const adminReminderKinds = ["Vaksin", "Obat", "Grooming"] as const;

export type AdminReminderKind = (typeof adminReminderKinds)[number];
export type AdminReminderTargetMode = "all" | "selected";
export type AdminReminderStatus =
  | "pending"
  | "processing"
  | "sent"
  | "failed";

export interface AdminPet {
  id: string;
  user_id: string;
  owner_name: string;
  name: string;
  type: string;
  age: number;
  country: string | null;
  description: string;
}

export interface AdminReminder {
  id: string;
  title: string;
  care_kind: AdminReminderKind;
  scheduled_at: string;
  target_mode: AdminReminderTargetMode;
  status: AdminReminderStatus;
  last_error: string | null;
}

function isAdminPet(value: unknown): value is AdminPet {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const pet = value as Partial<AdminPet>;
  return (
    typeof pet.id === "string" &&
    typeof pet.user_id === "string" &&
    typeof pet.owner_name === "string" &&
    typeof pet.name === "string" &&
    typeof pet.type === "string" &&
    typeof pet.age === "number" &&
    (typeof pet.country === "string" || pet.country === null) &&
    typeof pet.description === "string"
  );
}

function isAdminReminderKind(value: unknown): value is AdminReminderKind {
  return adminReminderKinds.some((kind) => kind === value);
}

function isAdminReminder(value: unknown): value is AdminReminder {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const reminder = value as Partial<AdminReminder>;
  return (
    typeof reminder.id === "string" &&
    typeof reminder.title === "string" &&
    isAdminReminderKind(reminder.care_kind) &&
    typeof reminder.scheduled_at === "string" &&
    (reminder.target_mode === "all" || reminder.target_mode === "selected") &&
    (reminder.status === "pending" ||
      reminder.status === "processing" ||
      reminder.status === "sent" ||
      reminder.status === "failed") &&
    (typeof reminder.last_error === "string" || reminder.last_error === null)
  );
}

export function getAdminReminderErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "Pengingat umum gagal diproses.";
  const normalizedMessage = message.toLowerCase();

  if (
    normalizedMessage.includes("admin_reminders") ||
    normalizedMessage.includes("admin_reminder_targets") ||
    normalizedMessage.includes("admin_list_pets") ||
    normalizedMessage.includes("create_admin_reminder")
  ) {
    return "Fitur pengingat umum belum tersedia di Supabase. Jalankan supabase/migrate-admin-reminders.sql terlebih dahulu.";
  }
  if (
    normalizedMessage.includes("row-level security") ||
    normalizedMessage.includes("permission denied")
  ) {
    return "Akses pengingat umum ditolak. Periksa role Admin Global dan kebijakan RLS Supabase.";
  }
  return message;
}

export async function fetchAdminPets(): Promise<AdminPet[]> {
  const { data, error } = await getSupabaseClient().rpc("admin_list_pets");
  if (error) {
    throw error;
  }

  const payload: unknown = data;
  if (!Array.isArray(payload) || !payload.every(isAdminPet)) {
    throw new Error("Format daftar hewan Admin Global tidak sesuai.");
  }
  return payload;
}

export async function fetchVisibleAdminReminders(): Promise<AdminReminder[]> {
  const { data, error } = await getSupabaseClient()
    .from("admin_reminders")
    .select(
      "id,title,care_kind,scheduled_at,target_mode,status,last_error",
    )
    .order("scheduled_at", { ascending: true });
  if (error) {
    throw error;
  }

  const payload: unknown = data;
  if (!Array.isArray(payload) || !payload.every(isAdminReminder)) {
    throw new Error("Format daftar pengingat umum tidak sesuai.");
  }
  return payload;
}

export async function createAdminReminder(input: {
  title: string;
  careKind: AdminReminderKind;
  scheduledAt: string;
  targetMode: AdminReminderTargetMode;
  petIds: string[];
}): Promise<string> {
  const { data, error } = await getSupabaseClient().rpc(
    "create_admin_reminder",
    {
      p_title: input.title,
      p_care_kind: input.careKind,
      p_scheduled_at: input.scheduledAt,
      p_target_mode: input.targetMode,
      p_pet_ids: input.petIds,
    },
  );
  if (error) {
    throw error;
  }
  if (typeof data !== "string" || data.length === 0) {
    throw new Error("Supabase tidak mengembalikan ID pengingat.");
  }
  return data;
}

export function parseAdminReminderDateTime(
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
