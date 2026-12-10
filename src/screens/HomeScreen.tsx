import { Ionicons } from "@expo/vector-icons";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AccountButton } from "../components/AccountButton";
import { AIAssistantView } from "../components/AIAssistantView";
import { DeviceLocationPanel } from "../components/DeviceLocationPanel";
import { NewsCarousel } from "../components/NewsCarousel";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkContext";

const ACCENT = "#2f5fff";
const INK = "#16161a";
const INK_MUTED = "#8e8e96";

type Props = {
  onMessages: () => void;
  onMap?: (query?: string) => void;
  onUrgence?: () => void;
};

export function HomeScreen({ onMap, onUrgence }: Props) {
  const { session, profile } = useAuth();
  const { isConnected, isLoraMode, pendingMessages } = useNetwork();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const styles = useMemo(() => homeStyles(width, height), [width, height]);
  const signedIn = !!session;

  const rootRef = useRef<View>(null);
  const [kbOffset, setKbOffset] = useState<number | null>(null);

  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const onShow = (e: { endCoordinates: { screenY: number; height: number } }) => {
      const kbTop = e.endCoordinates.screenY;
      if (!rootRef.current) return setKbOffset(e.endCoordinates.height);
      rootRef.current.measureInWindow((_x, y, _w, h) => {
        setKbOffset(Math.max(0, y + h - kbTop));
      });
    };
    const onHide = () => setKbOffset(null);

    const a = Keyboard.addListener(showEvt, onShow);
    const b = Keyboard.addListener(hideEvt, onHide);
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  const dockBottom = kbOffset == null ? styles.navClearance : kbOffset + styles.gutter * 0.5;

  const [query, setQuery] = useState("");
  const [assistantVisible, setAssistantVisible] = useState(false);

  return (
    <View ref={rootRef} collapsable={false} style={styles.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      <View style={[styles.topBar, { paddingTop: insets.top + styles.gutter * 0.4 }]}>
        <View style={styles.brand}>
          <Text style={styles.brandMark}>◎</Text>
          <View style={styles.flex}>
            <Text style={styles.brandText}>Connectéo</Text>
            <View style={styles.statusRow}>
              <View style={[styles.statusDot, !isConnected && styles.statusDotOff]} />
              <Text style={styles.statusText}>
                {isConnected ? "En ligne" : `Mode réduit · ${pendingMessages} en attente`}
              </Text>
            </View>
          </View>
        </View>

        {!isLoraMode && <AccountButton />}
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.eyebrow}>AUJOURD&apos;HUI</Text>
          <Text style={styles.hello}>
            {signedIn ? `Bonjour${profile?.username ? `, ${profile.username}` : ""}` : "Bienvenue"}
          </Text>
          <Text style={styles.subtitle}>Actualités, lieux et aide — en un seul endroit.</Text>
        </View>

        <View style={styles.sectionWrap}>
          <Text style={styles.sectionTitle}>Actualités</Text>
          <NewsCarousel />
        </View>
        {isLoraMode && (
          <View style={styles.offlinePanel}>
            <Text style={styles.sectionTitle}>Fonctions hors réseau</Text>
            <DeviceLocationPanel />
            <Text style={styles.offlineCaption}>
              La file de messages reste sur cet appareil. Aucune radio LoRa n’est connectée.
            </Text>
          </View>
        )}
      </ScrollView>

      <View style={[styles.searchDock, { bottom: dockBottom }]} pointerEvents="box-none">
        <View style={styles.searchBar}>
          <Ionicons name="search" size={styles.iconMd} color={INK_MUTED} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={() => setAssistantVisible(true)}
            returnKeyType="search"
            placeholder="Comment pouvons-nous vous aider ?"
            placeholderTextColor={INK_MUTED}
            style={styles.searchInput}
            autoCorrect={false}
          />
          <Pressable
            onPress={() => setAssistantVisible(true)}
            style={styles.sendBtn}
            accessibilityLabel="Ouvrir l’assistant Connectéo"
          >
            <Ionicons name="sparkles" size={styles.iconSm} color={ACCENT} />
          </Pressable>
        </View>
      </View>
      <Modal
        animationType="slide"
        presentationStyle="pageSheet"
        visible={assistantVisible}
        onRequestClose={() => setAssistantVisible(false)}
      >
        <AIAssistantView
          initialQuery={query}
          onClose={() => setAssistantVisible(false)}
          onSelectPlace={(name) => {
            setAssistantVisible(false);
            onMap?.(name);
          }}
        />
      </Modal>
    </View>
  );
}

function homeStyles(width: number, height: number) {
  const scale = Math.min(Math.max(width / 390, 0.86), 1.12);
  const gutter = Math.min(Math.max(width * 0.05, 12), 22);
  const type = (size: number) => Math.round(size * scale);
  const iconSm = type(14);
  const iconMd = type(18);
  const chip = Math.min(width * 0.1, 42);
  const navClearance = Math.max(height * 0.085, 56);
  const searchLift = Math.max(height * 0.075, 56);

  return {
    gutter,
    iconSm,
    iconMd,
    navClearance,
    searchLift,
    ...StyleSheet.create({
      root: { flex: 1, backgroundColor: "transparent" },
      flex: { flex: 1, minWidth: 0 },
      topBar: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
        paddingHorizontal: gutter,
        paddingBottom: gutter * 0.2,
      },
      brand: { flex: 1, flexDirection: "row", alignItems: "center", minWidth: 0, marginRight: gutter * 0.6, gap: gutter * 0.6 },
      brandMark: { color: INK, fontSize: type(28), lineHeight: type(32) },
      brandText: { color: INK, fontSize: type(18), fontWeight: "800", letterSpacing: -0.4 },
      statusRow: { flexDirection: "row", alignItems: "center", gap: gutter * 0.3, marginTop: gutter * 0.1 },
      statusDot: {
        width: Math.max(6, 7 * scale),
        height: Math.max(6, 7 * scale),
        borderRadius: 999,
        backgroundColor: "#4ade80",
      },
      statusDotOff: { backgroundColor: "#f87171" },
      statusText: { color: INK_MUTED, fontSize: type(11), fontWeight: "600" },
      content: {
        width: "100%",
        maxWidth: 560,
        alignSelf: "center",
        flexGrow: 1,
        paddingHorizontal: gutter,
        paddingTop: gutter * 0.9,
        paddingBottom: navClearance + searchLift,
      },
      hero: { marginBottom: gutter * 1.1, gap: gutter * 0.3 },
      eyebrow: {
        color: "rgba(122,155,255,0.95)",
        fontSize: type(11),
        fontWeight: "700",
        letterSpacing: 1.8,
      },
      hello: {
        color: INK,
        fontSize: type(28),
        fontWeight: "800",
        letterSpacing: -0.8,
        lineHeight: type(34),
      },
      subtitle: {
        color: INK_MUTED,
        fontSize: type(14),
        lineHeight: type(20),
        maxWidth: "85%",
      },
      sectionWrap: { gap: gutter * 0.6 },
      offlinePanel: { gap: gutter * 0.6, marginTop: gutter },
      offlineCaption: { color: INK_MUTED, fontSize: type(11), lineHeight: type(16) },
      sectionTitle: { color: INK, fontSize: type(16), fontWeight: "700", letterSpacing: -0.2 },
      searchDock: {
        position: "absolute",
        left: 0,
        right: 0,
        alignItems: "center",
        paddingHorizontal: gutter * 0.8,
        paddingBottom: gutter * 0.4,
      },
      searchBar: {
        flexDirection: "row",
        alignItems: "center",
        width: "100%",
        maxWidth: 560,
        gap: gutter * 0.5,
        paddingLeft: gutter * 0.8,
        paddingRight: gutter * 0.3,
        paddingVertical: gutter * 0.3,
        backgroundColor: "#fff",
        borderRadius: 999,
        elevation: 12,
        shadowColor: "#000",
        shadowOpacity: 0.28,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
      },
      searchInput: {
        flex: 1,
        minWidth: 0,
        color: INK,
        fontSize: type(14.5),
        paddingVertical: gutter * 0.55,
      },
      sendBtn: {
        width: chip,
        height: chip,
        aspectRatio: 1,
        borderRadius: 999,
        backgroundColor: INK,
        opacity: 0.35,
        alignItems: "center",
        justifyContent: "center",
      },
    }),
  };
}
