import * as Linking from "expo-linking";
import { Redirect, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { ScreenBackground } from "../../components/ScreenBackground";
import { supabaseAuth } from "../../lib/supabase";
import { createSessionFromUrl } from "../../services/auth";
import { colors } from "../../theme";

/**
 * Deep link OAuth. Si la session existe déjà (créée par openAuthSessionAsync),
 * on ne rejoue PAS le code PKCE (sinon flash d’erreur / écran bizarre).
 */
export default function AuthCallbackRoute() {
  const router = useRouter();
  const url = Linking.useURL();
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      const { data: existing } = await supabaseAuth.auth.getSession();
      if (cancelled) return;
      if (existing.session) {
        setStatus("ok");
        router.replace("/(tabs)");
        return;
      }

      const href = url ?? (await Linking.getInitialURL());
      if (!href || !/[?&#](access_token|code|refresh_token)=/.test(href)) {
        // Deep link sans tokens : retour silencieux (évite écran d’erreur flash)
        if (!cancelled) router.replace("/(tabs)");
        return;
      }

      const result = await createSessionFromUrl(href);
      if (cancelled) return;
      if (result.error) {
        setStatus("error");
        setMessage(result.error);
        return;
      }
      setStatus("ok");
      router.replace("/(tabs)");
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [url, router]);

  if (status === "ok") {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <ScreenBackground>
      <View style={styles.root}>
        {status === "loading" ? (
          <ActivityIndicator color={colors.goldAccent} size="large" />
        ) : (
          <>
            <Text style={styles.error}>{message ?? "Connexion impossible"}</Text>
            <Text style={styles.link} onPress={() => router.replace("/auth")}>
              Retour
            </Text>
          </>
        )}
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  error: { color: colors.danger, textAlign: "center", fontSize: 14 },
  link: { color: colors.goldAccent, fontWeight: "700", marginTop: 8 },
});
