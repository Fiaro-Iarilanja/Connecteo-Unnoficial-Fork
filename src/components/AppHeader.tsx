import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useNetwork } from "../context/NetworkContext";
import { AccountButton, HEADER_PAD_H } from "./AccountButton";
import { StatusPill } from "./StatusPill";

type AppHeaderProps = {
  overlay?: boolean;
};

export function AppHeader({ overlay = false }: AppHeaderProps) {
  const { isConnected } = useNetwork();
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents={overlay ? "box-none" : "auto"}
      style={[
        styles.container,
        { paddingTop: Math.max(insets.top, 8) + 8 },
        overlay && styles.overlay,
      ]}
    >
      <StatusPill label={isConnected ? "Connecté" : "Hors réseau"} />
      <AccountButton />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: HEADER_PAD_H,
    paddingBottom: 4,
  },
  overlay: {
    left: 0,
    position: "absolute",
    right: 0,
    top: 0,
    zIndex: 1,
  },
});
