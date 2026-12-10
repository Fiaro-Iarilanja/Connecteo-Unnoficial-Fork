import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import { useLocationTracking } from "../context/LocationTrackingContext";
import { useNetwork } from "../context/NetworkContext";
import { colors } from "../theme";

type IconName = keyof typeof Ionicons.glyphMap;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function SettingsScreen() {
  const { isConnected, isLoraMode, pendingMessages } = useNetwork();
  const { enabled: locationTracking, setEnabled: setLocationTracking } = useLocationTracking();
  const { session, profile, loading, signOut } = useAuth();

  const [alerts, setAlerts] = useState(true);
  const [messages, setMessages] = useState(true);

  const email = profile?.email ?? session?.user.email ?? "";
  const displayName = profile?.username || email || "Compte";

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.title}>Paramètres</Text>
      <Text style={styles.subtitle}>Personnalisez votre expérience Connectéo</Text>

      {!loading && session && (
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(displayName)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name}>{displayName}</Text>
            <Text style={styles.meta}>{email}</Text>
            <Pressable onPress={() => void signOut()}>
              <Text style={styles.logout}>Se déconnecter</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Section title="Notifications">
        <Toggle
          icon="notifications-outline"
          title="Alertes communautaires"
          meta="Météo, sanitaires, sécurité"
          value={alerts}
          onChange={setAlerts}
        />
        <Toggle
          icon="chatbubble-outline"
          title="Nouveaux messages"
          meta="Notifications SMS et chat"
          value={messages}
          onChange={setMessages}
        />
      </Section>

      <Section title="Localisation">
        <Toggle
          icon="navigate-outline"
          title="Suivi en temps réel"
          meta="Partager votre position en continu"
          value={locationTracking}
          onChange={(value) => void setLocationTracking(value)}
        />
      </Section>

      <Section title="Réseau">
        <View style={styles.row}>
          <View style={styles.icon}>
            <Ionicons color={colors.goldAccent} name={isLoraMode ? "radio-outline" : "wifi-outline"} size={19} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.rowTitle}>{isLoraMode ? "Mode réduit actif" : "Connexion Internet"}</Text>
            <Text style={styles.meta}>
              {isConnected ? "Services cloud disponibles" : `${pendingMessages} message(s) en attente sur cet appareil`}
            </Text>
          </View>
          <View style={[styles.connectionDot, isConnected && styles.connectionDotOnline]} />
        </View>
      </Section>

      <Text style={styles.version}>Connectéo v2.4.1 · © 2026</Text>
    </ScrollView>
  );
}

function Section({ title, children }: React.PropsWithChildren<{ title: string }>) {
  return (
    <View>
      <Text style={styles.section}>{title}</Text>
      <View style={styles.group}>{children}</View>
    </View>
  );
}

type ToggleProps = {
  icon: IconName;
  title: string;
  meta: string;
  value: boolean;
  onChange: (value: boolean) => void;
};

function Toggle({ icon, title, meta, value, onChange }: ToggleProps) {
  return (
    <View style={styles.row}>
      <View style={styles.icon}>
        <Ionicons color={colors.goldAccent} name={icon} size={19} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        <Text style={styles.meta}>{meta}</Text>
      </View>
      <Switch
        onValueChange={onChange}
        thumbColor="#FFFFFF"
        trackColor={{ false: "#D0D5DD", true: colors.goldAccent }}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 18, paddingBottom: 105 },
  flex: { flex: 1 },

  title: { color: colors.text, fontSize: 27, fontWeight: "700", marginTop: 18 },
  subtitle: { color: colors.textMuted, fontSize: 13, marginTop: -12 },

  profile: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 13,
    padding: 17,
  },
  avatar: {
    alignItems: "center",
    backgroundColor: "#EAF0FF",
    borderRadius: 28,
    height: 56,
    justifyContent: "center",
    width: 56,
  },
  avatarText: { color: colors.goldAccent, fontWeight: "700" },
  name: { color: colors.text, fontSize: 16, fontWeight: "700" },
  logout: { color: colors.goldAccent, fontSize: 12, fontWeight: "700", marginTop: 8 },
  meta: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 2 },

  section: {
    color: colors.goldAccent,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.4,
    textTransform: "uppercase",
  },
  group: {
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 9,
    overflow: "hidden",
  },
  row: {
    alignItems: "center",
    borderBottomColor: colors.border,
    borderBottomWidth: 1,
    flexDirection: "row",
    gap: 12,
    padding: 14,
  },
  icon: {
    alignItems: "center",
    backgroundColor: "#EAF0FF",
    borderRadius: 10,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  connectionDot: { backgroundColor: colors.danger, borderRadius: 5, height: 10, width: 10 },
  connectionDotOnline: { backgroundColor: "#237A49" },
  rowTitle: { color: colors.text, fontSize: 13, fontWeight: "700" },

  version: { color: colors.textMuted, fontSize: 10, textAlign: "center" },
});
