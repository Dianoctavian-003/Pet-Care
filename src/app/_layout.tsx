import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  useRouter,
  useSegments,
  type Href,
} from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  View,
  useColorScheme,
} from "react-native";
import type { NotificationResponse } from "expo-notifications";

import { AuthProvider, useAuth } from "@/context/AuthContext";
import { PetCareColors } from "@/constants/styles";
import { getNotificationHref } from "@/lib/notification-routing";

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const handledNotificationId = useRef<string | null>(null);

  useEffect(() => {
    if (isLoading) {
      return;
    }

    const isInAuthGroup = String(segments[0]) === "(auth)";
    if (!session && !isInAuthGroup) {
      router.replace("/(auth)/login" as Href);
    } else if (session && isInAuthGroup) {
      router.replace("/");
    }
  }, [isLoading, router, segments, session]);

  const routeNotificationResponse = useCallback(
    (response: NotificationResponse) => {
      if (!session) {
        return;
      }

      const notificationId = response.notification.request.identifier;
      if (handledNotificationId.current === notificationId) {
        return;
      }
      handledNotificationId.current = notificationId;

      router.push(
        getNotificationHref(response.notification.request.content.data),
      );
    },
    [router, session],
  );

  useEffect(() => {
    if (isLoading || Platform.OS === "web") {
      return;
    }

    let isMounted = true;
    let receivedSubscription: { remove: () => void } | undefined;
    let responseSubscription: { remove: () => void } | undefined;

    void import("expo-notifications")
      .then((Notifications) => {
        if (!isMounted) {
          return;
        }

        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldPlaySound: true,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
          }),
        });

        receivedSubscription =
          Notifications.addNotificationReceivedListener(() => {
            console.info("Pemberitahuan diterima saat aplikasi aktif.");
          });
        responseSubscription =
          Notifications.addNotificationResponseReceivedListener(
            routeNotificationResponse,
          );

        const lastResponse = Notifications.getLastNotificationResponse();
        if (lastResponse) {
          routeNotificationResponse(lastResponse);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          console.error("Gagal menyiapkan penerima pemberitahuan.", error);
        }
      });

    return () => {
      isMounted = false;
      receivedSubscription?.remove();
      responseSubscription?.remove();
    };
  }, [isLoading, routeNotificationResponse]);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={PetCareColors.secondary} size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)/login" />
      <Stack.Screen name="index" />
      <Stack.Screen name="pet/[id]" />
      <Stack.Screen name="push" />
      <Stack.Screen name="secure-vault" />
      <Stack.Screen name="catalog" />
      <Stack.Screen name="profile" />
      <Stack.Screen name="admin/catalog" />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: PetCareColors.background,
  },
});
