import { Ionicons } from "@expo/vector-icons";
import * as Location from 'expo-location';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sosService, type CreateSosAlertParams } from "@/services/sos";
import { useNetwork } from "../context/NetworkContext";
import { colors } from "../theme";

import { useCallback, useState } from 'react';

type SosScreenProps = {
  sent?: boolean;
  onBack?: () => void;
  onSend?: () => void;
  onSent?: (alertId: string) => void;
};

export function SosScreen({ sent: initialSent, onBack, onSend, onSent }: SosScreenProps) {
  const insets = useSafeAreaInsets();
  const { isConnected, queueLoraMessage } = useNetwork();
  const [sent, setSent] = useState(initialSent ?? false);
  const [queuedOffline, setQueuedOffline] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [networkType, setNetworkType] = useState<string>('inconnu');

  const getCurrentLocation = useCallback(async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return null;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      return {
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
        accuracy: loc.coords.accuracy || 0,
      };
    } catch (e) {
      console.warn('Location error:', e);
      return null;
    }
  }, []);

  const handleSendSos = useCallback(async (alertType: CreateSosAlertParams['alertType'] = 'sos') => {
    if (sending) return;

    setSending(true);
    setError(null);

    try {
      if (!isConnected) {
        queueLoraMessage(`Alerte ${alertType} déclenchée depuis l’application`);
        setQueuedOffline(true);
        setSent(true);
        onSend?.();
        return;
      }

      // Get location if not already available
      let loc = location;
      if (!loc) {
        loc = await getCurrentLocation();
        if (loc) setLocation(loc);
      }

      const params: CreateSosAlertParams = {
        alertType,
        message: `Alerte ${alertType} déclenchée depuis l'application`,
        latitude: loc?.latitude,
        longitude: loc?.longitude,
        accuracy: loc?.accuracy,
        networkType: networkType as any,
      };

      const alert = await sosService.createAlert(params);
      setSent(true);
      onSent?.(alert.id);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Échec de l'envoi SOS";
      setError(message);
      Alert.alert("Erreur SOS", message);
    } finally {
      setSending(false);
    }
  }, [getCurrentLocation, isConnected, location, networkType, onSend, onSent, queueLoraMessage, sending]);

  const handleCancel = useCallback(() => {
    setSent(false);
    setQueuedOffline(false);
    setError(null);
  }, []);

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 16), paddingBottom: Math.max(insets.bottom, 20) }]}>
      {onBack && (
        <Pressable onPress={onBack} style={styles.back}>
          <Ionicons color={colors.text} name="arrow-back" size={23} />
        </Pressable>
      )}
      <View style={styles.header}>
        <Text style={styles.eyebrow}>● MODE URGENCE</Text>
        <Text style={styles.title}>Besoin d’aide ?</Text>
        <Text style={styles.description}>
          {isConnected
            ? "Appuyez sur le bouton SOS pour transmettre une alerte à vos proches."
            : "Internet est indisponible. L’alerte sera gardée sur cet appareil et ne contactera pas les secours."}
        </Text>
      </View>

      <View style={styles.zone}>
        <Pressable
          onPress={sent ? handleCancel : () => handleSendSos('sos')}
          disabled={sending}
          style={[styles.sos, sent && styles.sent, sending && styles.sending]}
        >
          {sending && <ActivityIndicator color="#fff" size="large" />}
          <Text style={styles.sosText}>{sent ? (queuedOffline ? "EN ATTENTE" : "ENVOYÉ") : sending ? "..." : "SOS"}</Text>
          <Text style={styles.sosLabel}>
            {sent ? (queuedOffline ? "SUR CET APPAREIL" : "ALERTE ACTIVE") : sending ? "ENVOI..." : "ALERTER"}
          </Text>
        </Pressable>

        <Text style={styles.hint}>
          {sent
            ? queuedOffline ? "Aucun appel ni message n’a été envoyé. La file locale n’est pas une radio LoRa." : "Votre alerte a été envoyée avec votre position."
            : "Envoi prioritaire vers vos contacts."}
        </Text>

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>⚠ {error}</Text>
            <Pressable onPress={() => handleSendSos('sos')} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Réessayer</Text>
            </Pressable>
          </View>
        )}

        {location && (
          <View style={styles.locationInfo}>
            <Ionicons color={colors.goldAccent} name="location-outline" size={16} />
            <Text style={styles.locationText}>
              Position: {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
              {location.accuracy ? ` (±${Math.round(location.accuracy)}m)` : ''}
            </Text>
          </View>
        )}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  back: { padding: 8, position: "absolute", top: 8, left: 8, zIndex: 2 },
  header: { alignItems: "center", paddingHorizontal: 18, paddingTop: 24 },
  eyebrow: { color: colors.danger, fontSize: 11, fontWeight: "700", letterSpacing: 2, marginBottom: 12 },
  title: { color: colors.text, fontSize: 25, fontWeight: "700", marginBottom: 7 },
  description: { color: colors.textMuted, fontSize: 13, lineHeight: 20, textAlign: "center" },
  zone: { alignItems: "center", flex: 1, justifyContent: "center", gap: 16, paddingHorizontal: 20 },
  sos: {
    alignItems: "center",
    backgroundColor: "#c41e1e",
    borderColor: "rgba(255,100,100,0.3)",
    borderRadius: 100,
    borderWidth: 8,
    height: 170,
    justifyContent: "center",
    shadowColor: "#c41e1e",
    shadowOpacity: 0.7,
    shadowRadius: 25,
    width: 170,
  },
  sending: { opacity: 0.7 },
  sent: { backgroundColor: "#237a49" },
  sosText: { color: "#fff", fontSize: 37, fontWeight: "800", letterSpacing: 2 },
  sosLabel: { color: "rgba(255,255,255,0.9)", fontSize: 10, fontWeight: "700", letterSpacing: 2 },
  hint: { color: colors.textMuted, fontSize: 12, marginTop: 8, maxWidth: 270, textAlign: "center" },
  errorBox: {
    backgroundColor: "rgba(196,30,30,0.2)",
    borderColor: colors.danger,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    width: "100%",
    maxWidth: 300,
    alignItems: "center",
    gap: 8,
  },
  errorText: { color: colors.danger, fontSize: 13, textAlign: "center" },
  retryBtn: { backgroundColor: colors.gold, paddingHorizontal: 20, paddingVertical: 8, borderRadius: 8 },
  retryBtnText: { color: "#111114", fontWeight: "700" },
  locationInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(214,201,143,0.1)",
    borderColor: "rgba(214,201,143,0.3)",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 300,
  },
  locationText: { color: colors.textMuted, fontSize: 11, fontFamily: 'monospace' },
  actions: { flexDirection: "row", gap: 9, paddingBottom: 12 },
  action: {
    alignItems: "center",
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    gap: 7,
    paddingVertical: 13,
    opacity: 1,
  },
  actionIcon: {
    alignItems: "center",
    backgroundColor: "#EAF0FF",
    borderColor: "#C7D7FE",
    borderRadius: 11,
    borderWidth: 1,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  actionText: { color: colors.text, fontSize: 11, fontWeight: "600" },
});
