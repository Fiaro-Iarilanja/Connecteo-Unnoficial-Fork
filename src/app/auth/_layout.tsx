import { Stack } from "expo-router";

import { colors } from "../../theme";

/** Pas d’animation entre /auth et /auth/callback → évite le flash bizarre au SSO. */
export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "none",
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
