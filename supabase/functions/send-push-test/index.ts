import { withSupabase } from "@supabase/server";

const expoPushEndpoint = "https://exp.host/--/api/v2/push/send";
const maxDelaySeconds = 60;

type PushTestRequest = {
  title: string;
  body: string;
  delaySeconds: number;
};

type ExpoTicket = {
  status: "ok" | "error";
  id?: string;
  details?: {
    error?: string;
  };
};

function isPushTestRequest(value: unknown): value is PushTestRequest {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const request = value as Partial<PushTestRequest>;
  return (
    typeof request.title === "string" &&
    request.title.trim().length > 0 &&
    request.title.length <= 80 &&
    typeof request.body === "string" &&
    request.body.trim().length > 0 &&
    request.body.length <= 240 &&
    typeof request.delaySeconds === "number" &&
    Number.isInteger(request.delaySeconds) &&
    request.delaySeconds >= 0 &&
    request.delaySeconds <= maxDelaySeconds
  );
}

function isExpoTicket(value: unknown): value is ExpoTicket {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const ticket = value as Partial<ExpoTicket>;
  return ticket.status === "ok" || ticket.status === "error";
}

export default {
  fetch: withSupabase(
    { auth: "user" },
    async (request, { supabaseAdmin, userClaims }) => {
      if (request.method !== "POST") {
        return Response.json(
          { error: "Metode request tidak didukung." },
          { status: 405 },
        );
      }
      if (!userClaims) {
        return Response.json(
          { error: "Sesi pengguna tidak ditemukan." },
          { status: 401 },
        );
      }

      const requestBody: unknown = await request.json().catch(() => null);
      if (!isPushTestRequest(requestBody)) {
        return Response.json(
          { error: "Data tes push tidak valid." },
          { status: 400 },
        );
      }

      const { data: tokenRow, error: tokenError } = await supabaseAdmin
        .from("push_tokens")
        .select("expo_push_token")
        .eq("user_id", userClaims.id)
        .maybeSingle();
      if (tokenError) {
        console.error("Gagal membaca token push untuk pengguna.", {
          userId: userClaims.id,
          error: tokenError.message,
        });
        return Response.json(
          { error: "Gagal membaca token push yang terdaftar." },
          { status: 500 },
        );
      }
      if (
        !tokenRow ||
        typeof tokenRow.expo_push_token !== "string" ||
        !tokenRow.expo_push_token
      ) {
        return Response.json(
          {
            error:
              "Token push belum terdaftar. Daftarkan token terlebih dahulu.",
          },
          { status: 404 },
        );
      }

      if (requestBody.delaySeconds > 0) {
        await new Promise<void>((resolve) => {
          setTimeout(resolve, requestBody.delaySeconds * 1000);
        });
      }

      let expoResponse: Response;
      try {
        expoResponse = await fetch(expoPushEndpoint, {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify([
            {
              to: tokenRow.expo_push_token,
              title: requestBody.title.trim(),
              body: requestBody.body.trim(),
              sound: "default",
              channelId: "default",
              data: { screen: "/push" },
            },
          ]),
        });
      } catch (error) {
        console.error("Tidak dapat menghubungi Expo Push API.", {
          errorName: error instanceof Error ? error.name : "UnknownError",
        });
        return Response.json(
          { error: "Tidak dapat terhubung ke layanan push Expo." },
          { status: 502 },
        );
      }

      const expoPayload: unknown = await expoResponse.json().catch(() => null);
      if (!expoResponse.ok) {
        console.error("Expo Push API menolak request tes.", {
          userId: userClaims.id,
          status: expoResponse.status,
        });
        return Response.json(
          { error: "Expo Push API menolak request tes." },
          { status: 502 },
        );
      }

      if (
        typeof expoPayload !== "object" ||
        expoPayload === null ||
        !("data" in expoPayload) ||
        !Array.isArray(expoPayload.data) ||
        !isExpoTicket(expoPayload.data[0])
      ) {
        console.error("Respons ticket Expo tidak valid.", {
          userId: userClaims.id,
        });
        return Response.json(
          { error: "Respons ticket dari Expo tidak valid." },
          { status: 502 },
        );
      }

      const ticket = expoPayload.data[0];
      if (ticket.status === "error") {
        const code = ticket.details?.error;
        console.error("Expo gagal menerima push test.", {
          userId: userClaims.id,
          code,
        });
        return Response.json(
          {
            error: "Expo gagal menerima notifikasi.",
            ...(code ? { code } : {}),
          },
          { status: 502 },
        );
      }
      if (typeof ticket.id !== "string") {
        console.error("Ticket Expo tidak menyertakan ID.", {
          userId: userClaims.id,
        });
        return Response.json(
          { error: "Ticket Expo tidak menyertakan ID." },
          { status: 502 },
        );
      }

      return Response.json({
        ticketId: ticket.id,
        ticketStatus: ticket.status,
      });
    },
  ),
};
