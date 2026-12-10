import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Image, Pressable, StyleSheet, Text } from "react-native";

import { useAuth } from "../context/AuthContext";
import { profileAvatar, profileDisplayName, profileInitials } from "../services/auth";
import { colors } from "../theme";

export const ACCOUNT_BTN_SIZE = 42;
export const HEADER_PAD_H = 20;

export function AccountButton() {
  const router = useRouter();
  const { session, profile } = useAuth();
  const signedIn = !!session;
  const avatarUrl = signedIn ? profileAvatar(profile, session) : null;
  const initials = signedIn ? profileInitials(profileDisplayName(profile, session)) : null;

  return (
    <Pressable
      onPress={() => router.push(signedIn ? "/profile" : "/auth")}
      style={styles.account}
      hitSlop={8}
      accessibilityLabel={signedIn ? "Ouvrir le profil" : "Se connecter"}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} style={styles.avatar} />
      ) : initials ? (
        <Text style={styles.initials}>{initials}</Text>
      ) : (
        <Ionicons color={colors.goldAccent} name="person-outline" size={18} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  account: {
    width: ACCOUNT_BTN_SIZE,
    height: ACCOUNT_BTN_SIZE,
    borderRadius: ACCOUNT_BTN_SIZE / 2,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatar: { width: ACCOUNT_BTN_SIZE, height: ACCOUNT_BTN_SIZE },
  initials: { color: colors.goldAccent, fontSize: 13, fontWeight: "700" },
});
