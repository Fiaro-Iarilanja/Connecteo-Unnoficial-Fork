import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme";

type UserAlertModalProps = {
  message: string | null;
  createdAt?: string;
  onClose: () => void;
};

export function UserAlertModal({ message, createdAt, onClose }: UserAlertModalProps) {
  if (!message) return null;

  const formattedDate = createdAt
    ? new Date(createdAt).toLocaleString()
    : null;

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Text style={styles.icon}>!</Text>
          </View>

          <Text style={styles.eyebrow}>NOTIFICATION</Text>
          <Text style={styles.title}>Nouvelle alerte</Text>
          <Text style={styles.message}>{message}</Text>

          {formattedDate && <Text style={styles.date}>{formattedDate}</Text>}

          <Pressable
            accessibilityRole="button"
            onPress={onClose}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>Compris</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.72)",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 390,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(214, 201, 143, 0.45)",
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 24,
    paddingVertical: 28,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  iconCircle: {
    alignItems: "center",
    justifyContent: "center",
    width: 54,
    height: 54,
    marginBottom: 14,
    borderRadius: 27,
    backgroundColor: colors.goldAccent,
  },
  icon: {
    color: "#FFFFFF",
    fontSize: 30,
    fontWeight: "900",
  },
  eyebrow: {
    color: colors.goldAccent,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
  },
  title: {
    marginTop: 8,
    color: colors.text,
    fontSize: 23,
    fontWeight: "800",
  },
  message: {
    marginTop: 16,
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  date: {
    marginTop: 14,
    color: colors.textMuted,
    fontSize: 11,
  },
  button: {
    width: "100%",
    alignItems: "center",
    marginTop: 24,
    borderRadius: 13,
    backgroundColor: colors.goldAccent,
    paddingVertical: 13,
  },
  buttonPressed: {
    opacity: 0.75,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
});
