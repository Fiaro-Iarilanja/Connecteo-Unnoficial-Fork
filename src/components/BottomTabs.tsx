import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { colors } from "../theme";

export type TabKey = "home" | "map" | "messages" | "sos" | "settings";

type BottomTabsProps = {
  activeTab: TabKey;
  onTabPress: (tab: TabKey) => void;
};

const tabs: {
  key: TabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: "home", label: "Accueil", icon: "home-outline" },
  { key: "map", label: "Carte", icon: "map-outline" },
  { key: "messages", label: "Messages", icon: "chatbubble-ellipses-outline" },
  { key: "sos", label: "Urgence", icon: "alert-circle-outline" },
  { key: "settings", label: "Réglages", icon: "settings-outline" },
];

export function BottomTabs({ activeTab, onTabPress }: BottomTabsProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { bottom: Math.max(insets.bottom, 16) }]}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.key;
        const isSos = tab.key === "sos";
        const color = isSos
          ? isActive
            ? "#ff9999"
            : colors.danger
          : isActive
            ? colors.gold
            : colors.textMuted;

        return (
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            key={tab.key}
            onPress={() => onTabPress(tab.key)}
            style={[styles.tab, isActive && !isSos && styles.activeTab, isSos && styles.sosTab]}
          >
            <Ionicons color={color} name={tab.icon} size={21} />
            <Text style={[styles.label, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: 22,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    left: 16,
    paddingHorizontal: 8,
    paddingVertical: 10,
    position: "absolute",
    right: 16,
  },
  tab: {
    alignItems: "center",
    borderRadius: 14,
    gap: 3,
    minWidth: 52,
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  activeTab: {
    backgroundColor: "rgba(214, 201, 143, 0.18)",
  },
  sosTab: {
    backgroundColor: "rgba(255, 100, 100, 0.08)",
  },
  label: {
    fontSize: 9,
    fontWeight: "600",
  },
});
