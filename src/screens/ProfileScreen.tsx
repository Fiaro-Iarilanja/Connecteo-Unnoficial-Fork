import { Ionicons } from "@expo/vector-icons";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAuth } from "../context/AuthContext";
import { profileAvatar, profileDisplayName, profileInitials } from "../services/auth";
import { colors } from "../theme";

function roleLabel(role: string | null) {
  if (role === "admin") return "Administrateur";
  if (role === "simple_user") return "Utilisateur";
  return role || "Utilisateur";
}

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { session, profile, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const displayName = profileDisplayName(profile, session);
  const email = profile?.email || session?.user.email || "";
  const avatarUrl = profileAvatar(profile, session);
  const joined = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    : null;

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 20) }]}>
      <Pressable onPress={onBack} style={styles.back} accessibilityLabel="Retour">
        <Ionicons color={colors.text} name="arrow-back" size={23} />
      </Pressable>
      <Text style={styles.title}>Profil</Text>
      <View style={styles.card}>
        <View style={styles.avatar}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
          ) : (
            <Text style={styles.avatarText}>{profileInitials(displayName)}</Text>
          )}
        </View>
        <Text style={styles.name}>{displayName}</Text>
        <Text style={styles.role}>{roleLabel(profile?.role ?? null)}</Text>
      </View>
      <View style={styles.details}>
        <Detail icon="mail-outline" label="Email" value={email || "—"} />
        <Detail icon="person-outline" label="Nom d'utilisateur" value={profile?.username || "—"} />
        {joined ? <Detail icon="calendar-outline" label="Membre depuis" value={joined} /> : null}
      </View>
      <Pressable
        onPress={() => {
          void signOut().then(onBack);
        }}
        style={styles.logout}
      >
        <Text style={styles.logoutText}>Se déconnecter</Text>
      </Pressable>
    </View>
  );
}

function Detail({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Ionicons color={colors.goldAccent} name={icon} size={18} />
      <View style={styles.flex}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  back: { alignSelf: "flex-start", padding: 6 },
  title: { color: colors.text, fontSize: 27, fontWeight: "700", marginBottom: 18, marginTop: 12 },
  card: { alignItems: "center", backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 16, borderWidth: 1, padding: 24 },
  avatar: { alignItems: "center", backgroundColor: "#EAF0FF", borderRadius: 48, height: 96, justifyContent: "center", overflow: "hidden", width: 96 },
  avatarImage: { height: 96, width: 96 },
  avatarText: { color: colors.goldAccent, fontSize: 28, fontWeight: "700" },
  name: { color: colors.text, fontSize: 20, fontWeight: "700", marginTop: 14 },
  role: { color: colors.goldAccent, fontSize: 13, marginTop: 4 },
  details: { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 16, borderWidth: 1, marginTop: 16, overflow: "hidden" },
  row: { alignItems: "center", borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: "row", gap: 12, padding: 14 },
  flex: { flex: 1 },
  label: { color: colors.textMuted, fontSize: 11 },
  value: { color: colors.text, fontSize: 14, fontWeight: "600", marginTop: 2 },
  logout: { alignItems: "center", borderColor: colors.border, borderRadius: 12, borderWidth: 1, marginTop: 22, padding: 14 },
  logoutText: { color: colors.goldAccent, fontSize: 14, fontWeight: "700" },
});
