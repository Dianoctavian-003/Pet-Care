import Constants from "expo-constants";
import * as Device from "expo-device";
import { Platform } from "react-native";

export async function registerForPushNotificationsAsync(): Promise<string> {
  if (Platform.OS === "web") {
    throw new Error("Token push hanya dapat didaftarkan di aplikasi iOS atau Android.");
  }
  if (!Device.isDevice) {
    throw new Error("Pendaftaran token push membutuhkan perangkat fisik.");
  }

  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error(
      "Project ID Expo belum dikonfigurasi. Tambahkan extra.eas.projectId sebelum mendaftar token.",
    );
  }

  const Notifications = await import("expo-notifications");
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "Notifikasi Pet Care",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
    });
  }

  const existingPermissions = await Notifications.getPermissionsAsync();
  const permissions = existingPermissions.granted
    ? existingPermissions
    : await Notifications.requestPermissionsAsync();
  if (!permissions.granted) {
    throw new Error("Izin notifikasi belum diberikan.");
  }

  const token = await Notifications.getExpoPushTokenAsync({ projectId });
  return token.data;
}
