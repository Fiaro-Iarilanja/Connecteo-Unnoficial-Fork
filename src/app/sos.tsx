import { useRouter } from "expo-router";
import { useState } from "react";

import { SosScreen } from "../screens/SosScreen";
import { ScreenBackground } from "../components/ScreenBackground";

export default function SosRoute() {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const [alertId, setAlertId] = useState<string | null>(null);

  const handleSend = () => setSent(true);

  const handleSent = (id: string) => {
    setAlertId(id);
    // Optionnel: naviguer vers un écran de confirmation ou liste d'alertes
    // router.push(`/sos-confirmation?id=${id}`);
  };

  const handleBack = () => {
    if (sent) {
      setSent(false);
      setAlertId(null);
    } else {
      router.back();
    }
  };

  return (
    <ScreenBackground>
      <SosScreen
        sent={sent}
        onSend={handleSend}
        onBack={handleBack}
        onSent={handleSent}
      />
    </ScreenBackground>
  );
}