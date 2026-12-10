import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getCoverageZones } from "../services/connecteoService";
import { colors } from "../theme";

export function AdminScreen({ onLogout }: { onLogout: () => void }) {
  return <View style={styles.container}><View style={styles.header}><Text style={styles.brand}>◎ Connectéo <Text style={styles.badge}>● Admin</Text></Text><Pressable onPress={onLogout}><Ionicons color={colors.text} name="log-out-outline" size={23} /></Pressable></View><ScrollView contentContainerStyle={styles.content}><Text style={styles.title}>Tableau de bord</Text><View style={styles.kpis}>{[["Nœuds actifs", "142"], ["Utilisateurs", "1 847"], ["Couverture", "78%"], ["Zones blanches", "14"]].map(([label, value]) => <View key={label} style={styles.kpi}><Text style={styles.meta}>{label}</Text><Text style={styles.value}>{value}</Text><Text style={styles.good}>▲ évolution positive</Text></View>)}</View><Heading icon="globe-outline" text="Couverture par zone" />{getCoverageZones().map((zone) => <View key={zone.name} style={styles.coverage}><View style={styles.line}><Text style={styles.name}>{zone.name}</Text><Text style={styles.percent}>{zone.percentage}%</Text></View><View style={styles.track}><View style={[styles.fill, { width: `${zone.percentage}%` }]} /></View></View>)}<Heading icon="warning-outline" text="Alertes actives" />{["SOS reçu · Itaosy", "Nœud hors ligne · Toliara", "Batterie faible · Poste Nord"].map((alert) => <View key={alert} style={styles.alert}><Ionicons color={colors.danger} name="warning-outline" size={19} /><Text style={styles.name}>{alert}</Text></View>)}</ScrollView></View>;
}

function Heading({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) { return <View style={styles.heading}><Ionicons color={colors.goldAccent} name={icon} size={18} /><Text style={styles.section}>{text}</Text></View>; }

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 5 },
  brand: { color: "#fff", fontSize: 15, fontWeight: "700" },
  badge: { color: "#7dd87d", fontSize: 10 },
  content: { gap: 11, padding: 20, paddingBottom: 30 },
  title: { color: "#fff", fontSize: 24, fontWeight: "700", marginBottom: 5 },
  kpis: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  kpi: { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 13, borderWidth: 1, padding: 12, width: "48%" },
  meta: { color: colors.textMuted, fontSize: 10 },
  value: { color: "#fff", fontSize: 23, fontWeight: "700", marginVertical: 5 },
  good: { color: "#7dd87d", fontSize: 9 },
  heading: { alignItems: "center", flexDirection: "row", gap: 7, marginTop: 12 },
  section: { color: colors.goldAccent, fontSize: 11, fontWeight: "700", letterSpacing: 1, textTransform: "uppercase" },
  coverage: { marginTop: 5 },
  line: { flexDirection: "row", justifyContent: "space-between" },
  name: { color: "#fff", fontSize: 12 },
  percent: { color: colors.goldAccent, fontSize: 12, fontWeight: "700" },
  track: { backgroundColor: "rgba(255,255,255,0.12)", borderRadius: 3, height: 6, marginTop: 5, overflow: "hidden" },
  fill: { backgroundColor: "#7dd87d", borderRadius: 3, height: "100%" },
  alert: { alignItems: "center", backgroundColor: colors.surfaceMuted, borderRadius: 10, flexDirection: "row", gap: 10, padding: 11 },
});
