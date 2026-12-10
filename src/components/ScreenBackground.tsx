import { ImageBackground, StyleSheet, View } from "react-native";

export function ScreenBackground({ children, fullBleed = false }: React.PropsWithChildren<{ fullBleed?: boolean }>) {
  return (
    <ImageBackground
      source={require("../../assets/images/background.jpg")}
      resizeMode="cover"
      style={styles.container}
    >
      <View pointerEvents="none" style={styles.overlay} />
      <View style={[styles.content, fullBleed && styles.fullBleedContent]}>{children}</View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  content: { alignSelf: "center", flex: 1, maxWidth: 900, width: "100%" },
  fullBleedContent: { maxWidth: "100%" },
});
