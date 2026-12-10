import { StyleSheet, View } from "react-native";

import { AppHeader } from "./AppHeader";
import { ScreenBackground } from "./ScreenBackground";

type TabScreenProps = React.PropsWithChildren<{
  fullBleed?: boolean;
}>;

export function TabScreen({ children, fullBleed = false }: TabScreenProps) {
  return (
    <ScreenBackground fullBleed={fullBleed}>
      <View style={[styles.container, fullBleed && styles.fullBleedContainer]}>
        <AppHeader overlay={fullBleed} />
        <View style={[styles.content, fullBleed && styles.fullBleedContent]}>{children}</View>
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { alignSelf: "center", flex: 1, maxWidth: 760, width: "100%" },
  fullBleedContainer: { maxWidth: "100%", paddingTop: 0 },
  content: { flex: 1, paddingHorizontal: 20, paddingTop: 12, width: "100%" },
  fullBleedContent: {
    ...StyleSheet.absoluteFill,
    paddingHorizontal: 0,
    paddingTop: 0,
  },
});
