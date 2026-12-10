import { useFonts } from "expo-font";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, ImageBackground, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LocationPermissionModal } from "../components/LocationPermissionModal";
import { UserAlertModal } from "../components/UserAlertModal";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { LocationTrackingProvider, useLocationTracking } from "../context/LocationTrackingContext";
import { NetworkProvider } from "../context/NetworkContext";
import { subscribeToUserAlerts, unsubscribeFromUserAlerts } from "../services/alerts";
import {
  ensureLocationTracking,
  getLocationPermissionNeed,
  requestLocationAndStart,
  stopLocationTracking,
  type LocationPermissionNeed,
} from "../services/locationTracking";
import { colors } from "../theme";

export const unstable_settings = {
  initialRouteName: "index",
};

/** Affiche l'erreur au lieu d'un écran blanc silencieux. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorTitle}>Erreur au démarrage</Text>
      <Text style={styles.errorText}>{error.message}</Text>
      <Pressable onPress={retry} style={styles.retryBtn}>
        <Text style={styles.retryText}>Réessayer</Text>
      </Pressable>
    </View>
  );
}

function LocationTrackingManager() {
  const { session, loading } = useAuth();
  const { enabled, paused, ready, setEnabled } = useLocationTracking();
  const [need, setNeed] = useState<LocationPermissionNeed | null>(null);
  const waitingForSettings = useRef(false);
  const leftApp = useRef(false);

  useEffect(() => {
    if (loading || !ready) return;

    if (!session) {
      waitingForSettings.current = false;
      leftApp.current = false;
      setNeed(null);
      void stopLocationTracking();
      return;
    }

    if (paused) {
      setNeed(null);
      void stopLocationTracking();
      return;
    }

    let cancelled = false;

    const sync = async () => {
      const missing = await getLocationPermissionNeed();
      if (cancelled) return;

      if (!missing) {
        waitingForSettings.current = false;
        leftApp.current = false;
        setNeed(null);
        if (!enabled) await setEnabled(true);
        await ensureLocationTracking();
        return;
      }

      if (waitingForSettings.current && leftApp.current) {
        waitingForSettings.current = false;
        leftApp.current = false;
        setNeed(null);
        await stopLocationTracking();
        await setEnabled(false);
        return;
      }

      await stopLocationTracking();
      setNeed(missing);
    };

    void sync();

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") leftApp.current = true;
      if (state === "active") void sync();
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [enabled, loading, paused, ready, session, setEnabled]);

  const allow = async () => {
    const missing = await requestLocationAndStart();
    if (!missing) {
      await setEnabled(true);
      setNeed(null);
      return;
    }
    waitingForSettings.current = true;
    await Linking.openSettings();
  };

  return (
    <LocationPermissionModal
      need={need}
      onAllow={() => {
        void allow();
      }}
      onLater={() => {
        setNeed(null);
        void setEnabled(false);
      }}
    />
  );
}

function UserAlertsManager() {
  const { session, loading } = useAuth();
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [alertCreatedAt, setAlertCreatedAt] = useState<string | undefined>();

  useEffect(() => {
    if (loading || !session) {
      setAlertMessage(null);
      return;
    }

    const channel = subscribeToUserAlerts(session.user.id, (alert) => {
      setAlertMessage(alert.alerte);
      setAlertCreatedAt(alert.created_at);
    });

    return () => {
      void unsubscribeFromUserAlerts(channel);
    };
  }, [loading, session]);

  return (
    <UserAlertModal
      message={alertMessage}
      createdAt={alertCreatedAt}
      onClose={() => setAlertMessage(null)}
    />
  );
}

export default function RootLayout() {
  useFonts({
    Inter: require("../../assets/fonts/Inter-VariableFont_opsz,wght.ttf"),
  });

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.root}>
        <ImageBackground
          source={require("../../assets/images/background.jpg")}
          resizeMode="cover"
          style={styles.root}
        >
          <AuthProvider>
            <LocationTrackingProvider>
            <LocationTrackingManager />
            <UserAlertsManager />
            <NetworkProvider>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  contentStyle: { backgroundColor: "transparent" },
                  headerShown: false,
                  animation: "fade",
                }}
              />
            </NetworkProvider>
            </LocationTrackingProvider>
          </AuthProvider>
        </ImageBackground>
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  errorBox: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  errorTitle: { color: "#ff6464", fontSize: 18, fontWeight: "700" },
  errorText: { color: colors.text, fontSize: 13, textAlign: "center" },
  retryBtn: {
    marginTop: 8,
    backgroundColor: colors.goldAccent,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: { color: "#FFFFFF", fontWeight: "700" },
});
