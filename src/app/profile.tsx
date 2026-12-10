import { Redirect, useRouter } from "expo-router";

import { ScreenBackground } from "../components/ScreenBackground";
import { useAuth } from "../context/AuthContext";
import { ProfileScreen } from "../screens/ProfileScreen";

export default function ProfileRoute() {
  const router = useRouter();
  const { session, loading } = useAuth();

  if (!loading && !session) {
    return <Redirect href="/auth" />;
  }

  return (
    <ScreenBackground>
      <ProfileScreen
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)");
        }}
      />
    </ScreenBackground>
  );
}
