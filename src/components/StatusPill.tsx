import { StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

type StatusPillProps = {
  label?: string;
};

export function StatusPill({ label = "Connecté" }: StatusPillProps) {
  return (
    <View style={styles.container}>
      <View style={styles.dot} />
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  dot: {
    backgroundColor: colors.goldAccent,
    borderRadius: 5,
    height: 8,
    width: 8,
  },
  label: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: "600",
  },
});
