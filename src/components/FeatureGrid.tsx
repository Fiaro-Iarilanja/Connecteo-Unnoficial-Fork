import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkContext";
import { colors } from "../theme";

const features: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  desc: string;
  route: string;
  account?: boolean;
  onlineOnly?: boolean;
}[] = [
  { icon: "chatbubble-outline",   title: "Messages",   desc: "Discutez et échangez en temps réel.",        route: "/(tabs)/sms" },
  { icon: "map-outline",          title: "Carte",      desc: "Explorez les zones et votre réseau.",         route: "/(tabs)/map", onlineOnly: true },
  { icon: "alert-circle-outline", title: "Urgence",    desc: "Accédez rapidement aux fonctions SOS.",       route: "/sos" },
  { icon: "settings-outline",     title: "Paramètres", desc: "Personnalisez votre expérience.",             route: "/(tabs)/settings" },
  { icon: "person-outline",       title: "Mon compte", desc: "Profil et informations personnelles.",        route: "/auth", account: true },
  { icon: "radio-outline",        title: "Couverture", desc: "Consultez la disponibilité du réseau.",       route: "/(tabs)/map", onlineOnly: true },
];

export function FeatureGrid() {
  const { session } = useAuth();
  const { isLoraMode } = useNetwork();
  const visibleFeatures = isLoraMode ? features.filter((feature) => !feature.onlineOnly && !feature.account) : features;
  const rows = [];
  for (let i = 0; i < visibleFeatures.length; i += 2) rows.push(visibleFeatures.slice(i, i + 2));

  return (
    <View style={styles.grid}>
      {rows.map((row, ri) => (
        <View key={ri} style={styles.row}>
          {row.map((f) => (
            <Pressable
              key={f.title}
              onPress={() => {
                const route = f.account ? (session ? "/profile" : "/auth") : f.route;
                router.navigate(route as never);
              }}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <View style={styles.iconBox}>
                <Ionicons color={colors.goldAccent} name={f.icon} size={18} />
              </View>
              <Text style={styles.cardTitle}>{f.title}</Text>
              <Text style={styles.cardDesc}>{f.desc}</Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row:  { flexDirection: "row", gap: 10 },
  card: {
    flex: 1,
    minHeight: 105,
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardPressed: {
    borderColor: "#C7D7FE",
    backgroundColor: "#F8FAFF",
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EAF0FF",
    borderWidth: 1,
    borderColor: "#C7D7FE",
    marginBottom: 10,
  },
  cardTitle: { color: colors.text, fontSize: 13, fontWeight: "700", marginBottom: 3 },
  cardDesc:  { color: colors.textMuted, fontSize: 10, lineHeight: 14 },
});
