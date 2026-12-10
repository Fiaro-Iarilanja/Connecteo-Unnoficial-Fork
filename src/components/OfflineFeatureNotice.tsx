import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

type Props = {
  title: string;
  message: string;
};

export function OfflineFeatureNotice({ title, message }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Ionicons color={colors.goldAccent} name="cloud-offline-outline" size={26} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: "center",
    padding: 28,
  },
  icon: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 28,
    borderWidth: 1,
    height: 56,
    justifyContent: "center",
    marginBottom: 16,
    width: 56,
  },
  title: { color: colors.text, fontSize: 18, fontWeight: "700", textAlign: "center" },
  message: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 320, textAlign: "center" },
});