import { useRouter } from "expo-router";

import { ScreenBackground } from "../components/ScreenBackground";
import { AdminScreen } from "../screens/AdminScreen";

export default function AdminRoute() {
  const router = useRouter();
  return <ScreenBackground><AdminScreen onLogout={() => router.replace("/(tabs)")} /></ScreenBackground>;
}
