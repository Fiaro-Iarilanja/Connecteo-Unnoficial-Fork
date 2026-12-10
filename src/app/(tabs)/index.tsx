import { useRouter } from "expo-router";

import { ScreenBackground } from "../../components/ScreenBackground";
import { HomeScreen } from "../../screens/HomeScreen";

export default function HomeRoute() {
  const router = useRouter();

  return (
    <ScreenBackground>
      <HomeScreen
        onMessages={() => router.push("/(tabs)/sms")}
        onMap={(query) =>
          router.push({
            pathname: "/(tabs)/map",
            params: query ? { q: query } : undefined,
          })
        }
        onUrgence={() => router.push("/sos")}
      />
    </ScreenBackground>
  );
}
