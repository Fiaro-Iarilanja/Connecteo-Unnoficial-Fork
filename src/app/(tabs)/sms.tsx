import { useRouter } from "expo-router";

import { TabScreen } from "../../components/TabScreen";
import { useAuth } from "../../context/AuthContext";
import { MessagesScreen } from "../../screens/MessagesScreen";

export default function MessagesRoute() {
  const router = useRouter();
  const { session } = useAuth();

  return (
    <TabScreen>
      <MessagesScreen
        onUrgence={() => router.push("/sos")}
        signedIn={!!session}
        onSignIn={() => router.push("/auth")}
      />
    </TabScreen>
  );
}
