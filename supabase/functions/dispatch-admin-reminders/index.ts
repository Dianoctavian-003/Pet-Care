import { withSupabase } from "@supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const expoPushEndpoint = "https://exp.host/--/api/v2/push/send";
const pageSize = 1000;
const maxPushBatchSize = 100;

type DueReminder = {
  id: string;
  target_mode: "all" | "selected";
  care_kind: "Vaksin" | "Obat" | "Grooming";
  title: string;
  scheduled_at: string;
  attempts: number;
};

type PushTokenRow = {
  user_id: string;
  expo_push_token: string;
};

type AdminSupabaseClient = SupabaseClient;

function isDueReminder(value: unknown): value is DueReminder {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const reminder = value as Partial<DueReminder>;
  return (
    typeof reminder.id === "string" &&
    (reminder.target_mode === "all" || reminder.target_mode === "selected") &&
    (reminder.care_kind === "Vaksin" ||
      reminder.care_kind === "Obat" ||
      reminder.care_kind === "Grooming") &&
    typeof reminder.title === "string" &&
    typeof reminder.scheduled_at === "string" &&
    typeof reminder.attempts === "number"
  );
}

function isPushTokenRow(value: unknown): value is PushTokenRow {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const row = value as Partial<PushTokenRow>;
  return (
    typeof row.user_id === "string" &&
    typeof row.expo_push_token === "string"
  );
}

async function listPetOwnerIds(
  supabaseAdmin: AdminSupabaseClient,
  reminder: DueReminder,
): Promise<string[]> {
  const ownerIds = new Set<string>();
  if (reminder.target_mode === "selected") {
    const { data: targetRows, error: targetError } = await supabaseAdmin
      .from("admin_reminder_targets")
      .select("pet_id")
      .eq("reminder_id", reminder.id);
    if (targetError) {
      throw targetError;
    }
    const petIds = targetRows.map((row) => row.pet_id);
    if (!petIds.every((petId): petId is string => typeof petId === "string")) {
      throw new Error("Format target hewan pengingat tidak valid.");
    }
    for (let index = 0; index < petIds.length; index += pageSize) {
      const { data, error } = await supabaseAdmin
        .from("pets")
        .select("user_id")
        .is("legacy_catalog_id", null)
        .in("id", petIds.slice(index, index + pageSize));
      if (error) {
        throw error;
      }
      for (const pet of data) {
        if (typeof pet.user_id !== "string") {
          throw new Error("Pemilik hewan target tidak valid.");
        }
        ownerIds.add(pet.user_id);
      }
    }
    return Array.from(ownerIds);
  }

  for (let offset = 0;; offset += pageSize) {
    const { data, error } = await supabaseAdmin
      .from("pets")
      .select("user_id")
      .is("legacy_catalog_id", null)
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) {
      throw error;
    }
    for (const pet of data) {
      if (typeof pet.user_id !== "string") {
        throw new Error("Pemilik hewan target tidak valid.");
      }
      ownerIds.add(pet.user_id);
    }
    if (data.length < pageSize) {
      break;
    }
  }
  return Array.from(ownerIds);
}

async function listPushTokens(
  supabaseAdmin: AdminSupabaseClient,
  ownerIds: string[],
): Promise<PushTokenRow[]> {
  const pushTokens: PushTokenRow[] = [];
  for (let index = 0; index < ownerIds.length; index += pageSize) {
    const { data, error } = await supabaseAdmin
      .from("push_tokens")
      .select("user_id,expo_push_token")
      .in("user_id", ownerIds.slice(index, index + pageSize));
    if (error) {
      throw error;
    }
    if (!data.every(isPushTokenRow)) {
      throw new Error("Format token push di tabel push_tokens tidak valid.");
    }
    pushTokens.push(...data);
  }
  return pushTokens;
}

async function sendPushBatch(
  tokens: PushTokenRow[],
  reminder: DueReminder,
): Promise<string | null> {
  let rejectedCount = 0;
  for (let index = 0; index < tokens.length; index += maxPushBatchSize) {
    const batch = tokens.slice(index, index + maxPushBatchSize);
    const response = await fetch(expoPushEndpoint, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Accept-Encoding": "gzip, deflate",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        batch.map((token) => ({
          to: token.expo_push_token,
          title: `Pengingat ${reminder.care_kind}`,
          body: reminder.title,
          data: {
            screen: "/",
            reminderId: reminder.id,
          },
        })),
      ),
    });
    if (!response.ok) {
      throw new Error(`Expo Push Service merespons HTTP ${response.status}.`);
    }

    const payload: unknown = await response.json();
    if (
      typeof payload !== "object" ||
      payload === null ||
      !("data" in payload) ||
      !Array.isArray(payload.data)
    ) {
      throw new Error("Respons Expo Push Service tidak valid.");
    }
    if (payload.data.length !== batch.length) {
      throw new Error("Jumlah tiket dari Expo Push Service tidak sesuai.");
    }

    const invalidTickets = payload.data.filter(
      (ticket) =>
        typeof ticket !== "object" ||
        ticket === null ||
        !("status" in ticket) ||
        (ticket.status !== "ok" && ticket.status !== "error"),
    );
    if (invalidTickets.length > 0) {
      throw new Error("Status tiket dari Expo Push Service tidak valid.");
    }

    const rejectedTickets = payload.data.filter(
      (ticket) =>
        typeof ticket === "object" &&
        ticket !== null &&
        "status" in ticket &&
        ticket.status === "error",
    );
    if (rejectedTickets.length > 0) {
      rejectedCount += rejectedTickets.length;
      console.error("Sebagian tiket push ditolak Expo.", {
        reminderId: reminder.id,
        rejectedCount: rejectedTickets.length,
      });
    }
  }
  if (rejectedCount === tokens.length) {
    throw new Error("Expo menolak seluruh tiket push.");
  }
  return rejectedCount > 0
    ? `${rejectedCount} dari ${tokens.length} tiket push ditolak Expo.`
    : null;
}

async function dispatchDueReminders(supabaseAdmin: AdminSupabaseClient) {
  const { data, error } = await supabaseAdmin.rpc(
    "claim_due_admin_reminders",
    { p_limit: 25 },
  );
  if (error) {
    throw error;
  }
  if (!Array.isArray(data) || !data.every(isDueReminder)) {
    throw new Error("Format hasil claim pengingat tidak valid.");
  }

  const results: Array<{ id: string; status: string }> = [];
  for (const reminder of data) {
    let partialDeliveryWarning: string | null = null;
    try {
      const ownerIds = await listPetOwnerIds(supabaseAdmin, reminder);
      if (ownerIds.length === 0) {
        throw new Error("Target pengingat tidak memiliki hewan terdaftar.");
      }
      const tokens = await listPushTokens(supabaseAdmin, ownerIds);
      if (tokens.length === 0) {
        throw new Error(
          "Tidak ada penerima yang mendaftarkan Expo Push Token.",
        );
      }
      partialDeliveryWarning = await sendPushBatch(tokens, reminder);
    } catch (dispatchError) {
      const message = dispatchError instanceof Error
        ? dispatchError.message
        : "Pengiriman push gagal.";
      const { error: completionError } = await supabaseAdmin.rpc(
        "complete_admin_reminder",
        {
          p_reminder_id: reminder.id,
          p_success: false,
          p_error: message,
        },
      );
      if (completionError) {
        console.error("Status pengingat gagal diperbarui.", {
          reminderId: reminder.id,
          error: completionError.message,
        });
        results.push({ id: reminder.id, status: "status-update-failed" });
        continue;
      }
      console.error("Pengiriman pengingat gagal.", {
        reminderId: reminder.id,
        error: message,
      });
      results.push({
        id: reminder.id,
        status: reminder.attempts >= 5 ? "failed" : "retrying",
      });
      continue;
    }

    const { error: completionError } = await supabaseAdmin.rpc(
      "complete_admin_reminder",
      {
        p_reminder_id: reminder.id,
        p_success: true,
        p_error: partialDeliveryWarning,
      },
    );
    if (completionError) {
      console.error(
        "Push diterima, tetapi status pengingat gagal diperbarui.",
        {
          reminderId: reminder.id,
          error: completionError.message,
        },
      );
      results.push({ id: reminder.id, status: "status-update-failed" });
      continue;
    }
    results.push({ id: reminder.id, status: "sent" });
  }

  return results;
}

export default {
  fetch: withSupabase({ auth: "secret" }, async (_request, context) => {
    const results = await dispatchDueReminders(context.supabaseAdmin);
    return Response.json({ processed: results.length, results });
  }),
};
