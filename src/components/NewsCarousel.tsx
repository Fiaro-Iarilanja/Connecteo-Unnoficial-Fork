import { Ionicons } from "@expo/vector-icons";
import NetInfo from "@react-native-community/netinfo";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { colors } from "../theme";

const ACCENT = "#2f5fff";
const ACCENT_LIGHT = "#7a9bff";

const MAX_ITEMS = 8;

const FILTERS = [
  { label: "Tout", query: '(Madagascar) (urgence OR alerte OR "panne réseau" OR cyclone OR inondation OR "coupure majeure" OR "zone inaccessible") when:30d' },
  { label: "Panne réseau", query: '(Madagascar) ("panne réseau" OR "coupure réseau" OR télécommunications OR "réseau mobile") when:30d' },
  { label: "Cyclone", query: '(Madagascar) (cyclone OR "tempête tropicale") when:30d' },
  { label: "Inondation", query: '(Madagascar) (inondation OR inondations) when:30d' },
  { label: "Coupure majeure", query: '(Madagascar) ("coupure majeure" OR "coupure d’électricité" OR délestage) when:30d' },
  { label: "Zone inaccessible", query: '(Madagascar) ("zone inaccessible" OR "route coupée" OR "route impraticable") when:30d' },
] as const;

type NewsItem = { tag: string; date: string; title: string; link: string; ts: number };
type Status = "loading" | "ok" | "offline" | "error" | "empty";

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const formatDate = (ts: number) => {
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const decode = (s: string) =>
  s
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();

const pick = (block: string, tag: string) => {
  const m = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
  return m ? decode(m[1]) : "";
};

const parseFeed = (xml: string): NewsItem[] =>
  (xml.match(/<item>[\s\S]*?<\/item>/g) ?? [])
    .map((block) => {
      const raw = pick(block, "title");
      const source = pick(block, "source");
      const title = source && raw.endsWith(` - ${source}`) ? raw.slice(0, -(source.length + 3)) : raw;
      const ts = Date.parse(pick(block, "pubDate"));
      return { tag: source || "Actualité", date: formatDate(ts), title, link: pick(block, "link"), ts };
    })
    .filter((n) => n.title && n.link && !isNaN(n.ts))
    .sort((a, b) => b.ts - a.ts)
    .slice(0, MAX_ITEMS);

const MESSAGES: Record<Exclude<Status, "loading">, { icon: keyof typeof Ionicons.glyphMap; text: string }> = {
  ok: { icon: "newspaper-outline", text: "Aucune actualité réseau disponible pour le moment" },
  offline: { icon: "cloud-offline-outline", text: "Aucune connexion internet n'est disponible" },
  error: { icon: "alert-circle-outline", text: "Impossible de charger les actualités pour le moment" },
  empty: { icon: "newspaper-outline", text: "Aucune actualité réseau disponible pour le moment" },
};

export function NewsCarousel() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [online, setOnline] = useState<boolean | null>(null);
  const [index, setIndex] = useState(0);
  const [selectedFilter, setSelectedFilter] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const busy = useRef(false);
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 8000);
    try {
      const filter = FILTERS[selectedFilter];
      const feedUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(filter.query)}&hl=fr&gl=MG&ceid=MG:fr`;
      const res = await fetch(feedUrl, { signal: ctrl.signal });
      if (!res.ok) throw new Error(String(res.status));
      const list = parseFeed(await res.text());
      if (currentRequestId !== requestId.current) return;
      setItems(list);
      setIndex(0);
      setStatus(list.length ? "ok" : "empty");
    } catch {
      const net = await NetInfo.fetch();
      if (currentRequestId !== requestId.current) return;
      setStatus(net.isConnected === false || net.isInternetReachable === false ? "offline" : "error");
    } finally {
      clearTimeout(timeout);
    }
  }, [selectedFilter]);

  // Suivi de la connexion : recharge automatiquement dès que le réseau revient
  useEffect(
    () => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false && s.isInternetReachable !== false)),
    []
  );

  useEffect(() => {
    if (online === null) return;
    if (!online) {
      setStatus("offline");
      return;
    }
    setStatus("loading");
    load();
  }, [online, load]);

  const advance = useCallback(() => {
    if (busy.current || items.length < 2) return;
    busy.current = true;
    Animated.timing(fadeAnim, { toValue: 0, duration: 140, useNativeDriver: true }).start(() => {
      setIndex((i) => (i + 1) % items.length);
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start(() => {
        busy.current = false;
      });
    });
  }, [items.length, fadeAnim]);

  // Défilement auto ; le timer repart à zéro à chaque changement d'index (y compris au clic sur la flèche)
  useEffect(() => {
    if (status !== "ok" || items.length < 2) return;
    const t = setInterval(advance, 4500);
    return () => clearInterval(t);
  }, [status, items.length, index, advance]);

  const item = items[index];

  const selectFilter = (filterIndex: number) => {
    if (filterIndex === selectedFilter) return;
    setSelectedFilter(filterIndex);
    setIndex(0);
    setStatus("loading");
  };

  return (
    <View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
        style={styles.filtersScroll}
      >
        {FILTERS.map((filter, filterIndex) => (
          <Pressable
            key={filter.label}
            onPress={() => selectFilter(filterIndex)}
            style={[styles.filter, selectedFilter === filterIndex && styles.filterActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: selectedFilter === filterIndex }}
          >
            <Text style={[styles.filterText, selectedFilter === filterIndex && styles.filterTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      <View style={styles.card}>
        {status === "ok" && item ? (
          <>
            <View style={styles.cardTop}>
              <View style={styles.tag}>
                <Text style={styles.tagText} numberOfLines={1}>
                  {item.tag}
                </Text>
              </View>
              <View style={styles.dateChip}>
                <Text style={styles.dateText}>{item.date}</Text>
              </View>
            </View>

            <Pressable onPress={() => Linking.openURL(item.link)}>
              <Animated.View style={[styles.cardCopy, { opacity: fadeAnim }]}>
                <Text style={styles.cardTitle} numberOfLines={3}>
                  {item.title}
                </Text>
                <Text style={styles.cardText}>Lire l'article ›</Text>
              </Animated.View>
            </Pressable>

            {items.length > 1 && (
              <Pressable onPress={advance} style={styles.arrowBtn} accessibilityLabel="Actualité suivante">
                <Ionicons name="chevron-forward" size={16} color="#fff" />
              </Pressable>
            )}
          </>
        ) : status === "loading" ? (
          <View style={styles.center}>
            <ActivityIndicator color={ACCENT_LIGHT} />
          </View>
        ) : (
          <View style={styles.center}>
            <Ionicons color={ACCENT_LIGHT} name={MESSAGES[status].icon} size={30} />
            <Text style={styles.centerText}>{MESSAGES[status].text}</Text>
          </View>
        )}
      </View>

      {status === "ok" && items.length > 1 && (
        <View style={styles.dots}>
          {items.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  filtersScroll: { marginBottom: 12 },
  filters: { gap: 8, paddingRight: 18 },
  filter: {
    borderColor: "#d9dce6",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  filterActive: { backgroundColor: ACCENT, borderColor: ACCENT },
  filterText: { color: "#5f6470", fontSize: 12, fontWeight: "600" },
  filterTextActive: { color: "#fff" },
  card: {
    height: 210,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  cardTop: {
    position: "absolute",
    top: 16,
    left: 16,
    right: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  tag: {
    flexShrink: 1,
    backgroundColor: "rgba(47,95,255,0.9)",
    borderWidth: 1,
    borderColor: "rgba(122,155,255,0.45)",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  tagText: { color: "#fff", fontSize: 10.5, fontWeight: "700" },
  dateChip: {
    backgroundColor: "#F2F4F7",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  dateText: { color: colors.text, fontSize: 10.5, fontWeight: "700" },
  cardCopy: { paddingLeft: 18, paddingRight: 62, paddingBottom: 18 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: "700", lineHeight: 22, letterSpacing: -0.3, marginBottom: 6 },
  cardText: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  arrowBtn: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: "#F2F4F7",
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 28,
  },
  centerText: { color: colors.textMuted, fontSize: 13, lineHeight: 18, textAlign: "center" },
  dots: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#D0D5DD" },
  dotActive: { width: 18, borderRadius: 8, backgroundColor: ACCENT },
});
