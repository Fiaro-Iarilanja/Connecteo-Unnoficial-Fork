import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

export function DeviceLocationPanel() {
  const [location, setLocation] = useState<Location.LocationObject | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = async () => {
    setLoading(true);
    setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setError("Autorise la localisation dans les réglages Android.");
        return;
      }

      if (!(await Location.hasServicesEnabledAsync())) {
        setError("Active la localisation GPS dans les réglages du téléphone.");
        return;
      }

      const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 120_000 });
      if (lastKnown) setLocation(lastKnown);

      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        mayShowUserSettingsDialog: false,
      });
      setLocation(current);
    } catch {
      setError("Position indisponible. Va à l’extérieur ou près d’une fenêtre et réessaie.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View style={styles.icon}>
          <Ionicons color={colors.goldAccent} name="navigate-outline" size={18} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>Ma position GPS</Text>
          <Text style={styles.caption}>Fonctionne sans Internet ni LoRa, avec GPS et autorisation activés.</Text>
        </View>
        <Pressable accessibilityLabel="Actualiser ma position GPS" disabled={loading} onPress={() => void locate()} style={styles.button}>
          {loading ? <ActivityIndicator color="#111114" size="small" /> : <Ionicons color="#111114" name="locate" size={19} />}
        </Pressable>
      </View>
      {location ? (
        <Text selectable style={styles.coordinates}>
          {location.coords.latitude.toFixed(6)}, {location.coords.longitude.toFixed(6)}  ·  ±{Math.round(location.coords.accuracy ?? 0)} m
        </Text>
      ) : (
        <Text style={styles.caption}>{error ?? "Position non demandée."}</Text>
      )}
      {location && error ? <Text style={styles.caption}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 12, borderWidth: 1, gap: 8, padding: 12 },
  heading: { alignItems: "center", flexDirection: "row", gap: 10 },
  icon: { alignItems: "center", backgroundColor: "rgba(214,201,143,0.15)", borderRadius: 10, height: 36, justifyContent: "center", width: 36 },
  copy: { flex: 1, gap: 2 },
  title: { color: colors.text, fontSize: 13, fontWeight: "700" },
  caption: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  coordinates: { color: colors.gold, fontFamily: "monospace", fontSize: 12, lineHeight: 18 },
  button: { alignItems: "center", backgroundColor: colors.goldAccent, borderRadius: 18, height: 36, justifyContent: "center", width: 36 },
});