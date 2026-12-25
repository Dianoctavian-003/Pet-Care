import type { Href } from "expo-router";

type NotificationPayload = Record<string, unknown>;

export function getNotificationHref(data: unknown): Href {
  if (typeof data !== "object" || data === null) {
    return "/";
  }

  const payload = data as NotificationPayload;
  const screen = payload.screen;
  if (typeof screen !== "string") {
    return "/";
  }

  if (screen === "/push") {
    return "/push";
  }
  if (screen === "/secure-vault") {
    return "/secure-vault";
  }

  const petMatch = /^\/pet\/([A-Za-z0-9_-]+)$/.exec(screen);
  if (
    !petMatch ||
    typeof payload.name !== "string" ||
    typeof payload.type !== "string"
  ) {
    return "/";
  }

  const params: {
    id: string;
    name: string;
    type: string;
    age?: string;
    country?: string;
    description?: string;
  } = {
    id: petMatch[1],
    name: payload.name,
    type: payload.type,
  };
  if (typeof payload.age === "string") {
    params.age = payload.age;
  }
  if (typeof payload.country === "string") {
    params.country = payload.country;
  }
  if (typeof payload.description === "string") {
    params.description = payload.description;
  }

  return { pathname: "/pet/[id]", params };
}
