import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import type { LocationPermissionNeed } from "@/services/locationTracking";
import { colors } from "@/theme";

type LocationPermissionModalProps = {
  need: LocationPermissionNeed | null;
  onAllow: () => void;
  onLater: () => void;
};

const COPY: Record<LocationPermissionNeed, { title: string; message: string }> = {
  foreground: {
    title: "Autoriser la localisation",
    message: "Connecteo a besoin de votre position pour la partager.",
  },
  background: {
    title: "Autoriser la localisation",
    message:
      "Pour continuer le suivi lorsque l'application n'est pas ouverte, choisissez « Tout le temps » dans les autorisations.",
  },
};

export function LocationPermissionModal({ need, onAllow, onLater }: LocationPermissionModalProps) {
  if (!need) return null;

  const copy = COPY[need];

  return (
    <Modal animationType="fade" transparent visible onRequestClose={onLater}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>{copy.title}</Text>
          <Text style={styles.message}>{copy.message}</Text>

          <Pressable
            accessibilityRole="button"
            onPress={onAllow}
            style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
          >
            <Text style={styles.buttonText}>Autoriser</Text>
          </Pressable>

          <Pressable accessibilityRole="button" onPress={onLater} style={styles.later}>
            <Text style={styles.laterText}>Plus tard</Text>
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
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 24,
    backgroundColor: colors.surface,
    paddingHorizontal: 24,
    paddingVertical: 28,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  message: {
    marginTop: 14,
    color: colors.text,
    fontSize: 16,
    lineHeight: 24,
    textAlign: "center",
  },
  button: {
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
  later: {
    alignItems: "center",
    marginTop: 14,
    paddingVertical: 8,
  },
  laterText: {
    color: colors.textMuted,
    fontSize: 14,
    fontWeight: "600",
  },
});
