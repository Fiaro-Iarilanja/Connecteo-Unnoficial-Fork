import { Redirect, useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { ScreenBackground } from "../../components/ScreenBackground";
import { useAuth } from "../../context/AuthContext";
import { AuthScreen } from "../../screens/AuthScreen";
import { colors } from "../../theme";

export default function AuthRoute() {
  const router = useRouter();
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <ScreenBackground>
        <View style={styles.center}>
          <ActivityIndicator color={colors.goldAccent} size="large" />
        </View>
      </ScreenBackground>
    );
  }

  if (session) {
    return <Redirect href="/(tabs)" />;
  }

  return (
    <ScreenBackground>
      <AuthScreen
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)");
        }}
        onSuccess={() => router.replace("/(tabs)")}
      />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
});
