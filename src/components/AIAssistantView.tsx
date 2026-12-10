import { Ionicons } from "@expo/vector-icons";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { useNetwork } from "../context/NetworkContext";
import { sendAIMessage } from "../services/aiAssistantService";
import { colors } from "../theme";
import { AIMessage, PlaceSuggestion } from "../types/ai";

type Props = {
  initialQuery?: string;
  onClose: () => void;
  onSelectPlace: (name: string, coords: [number, number], address?: string) => void;
};

export function AIAssistantView({ initialQuery, onClose, onSelectPlace }: Props) {
  const { isLoraMode } = useNetwork();
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const initialSentRef = useRef(false);

  const scrollToBottom = useCallback(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 120);
  }, []);

  const handleSend = useCallback(async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading || isLoraMode) return;

    const userMessage: AIMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    const newHistory = [...messages, userMessage];
    setMessages(newHistory);
    setInputText("");
    setLoading(true);
    scrollToBottom();

    try {
      const response = await sendAIMessage(trimmed, newHistory);
      const assistantMessage: AIMessage = {
        id: `ai-${Date.now()}`,
        sender: "assistant",
        text: response.text,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        places: response.places,
        externalLinks: response.externalLinks,
        provider: response.provider,
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch {
      const errorMessage: AIMessage = {
        id: `ai-err-${Date.now()}`,
        sender: "assistant",
        text: "Désolé, une erreur technique est survenue. Vous pouvez réessayer dans un instant.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        provider: "local",
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
      scrollToBottom();
    }
  }, [isLoraMode, loading, messages, scrollToBottom]);

  useEffect(() => {
    if (!isLoraMode && initialQuery && initialQuery.trim() && !initialSentRef.current) {
      initialSentRef.current = true;
      void handleSend(initialQuery);
    }
  }, [handleSend, initialQuery, isLoraMode]);

  const handleOpenLink = async (url: string) => {
    if (isLoraMode) return;
    try {
      if (Platform.OS === "web") {
        window.open(url, "_blank");
      } else {
        await WebBrowser.openBrowserAsync(url);
      }
    } catch {
      await Linking.openURL(url);
    }
  };

  const quickSuggestions = [
    "🏥 Hôpitaux d'urgence",
    "💊 Pharmacies à proximité",
    "📦 Bureaux de poste",
    "📶 Comment marche l'appli ?",
  ];

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 10 : 0}
      style={styles.container}
    >
      {/* ── En-tête Clair ── */}
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <View style={styles.headerInfo}>
          <View style={styles.aiBadge}>
            <Ionicons color={colors.goldAccent} name="sparkles" size={15} />
          </View>
          <View>
            <Text style={styles.headerTitle}>Assistant Connecteo</Text>
            <Text style={styles.headerSubtitle}>
              Recherche intelligente & Suggestions
            </Text>
          </View>
        </View>

        <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="Fermer l'assistant">
          <Ionicons color="#334155" name="close" size={20} />
        </Pressable>
      </View>

      {isLoraMode && (
        <View style={styles.offlineNotice}>
          <Ionicons color={colors.goldAccent} name="cloud-offline-outline" size={17} />
          <Text style={styles.offlineNoticeText}>L’assistant IA nécessite Internet. Il est suspendu en mode réduit.</Text>
        </View>
      )}

      {/* ── Historique de discussion ── */}
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.messagesContainer}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 && !loading && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIcon}>
              <Ionicons color={colors.goldAccent} name="search-outline" size={28} />
            </View>
            <Text style={styles.emptyTitle}>Que recherchez-vous aujourd&apos;hui ?</Text>
            <Text style={styles.emptySubtitle}>
              Je peux vous recommander des lieux et vous les afficher directement sur la carte, ou vous orienter vers des liens utiles.
            </Text>

            <View style={styles.quickChips}>
              {quickSuggestions.map((item, index) => (
                <Pressable
                  disabled={isLoraMode}
                  key={index}
                  onPress={() => void handleSend(item)}
                  style={styles.quickChip}
                >
                  <Text style={styles.quickChipText}>{item}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        {messages.map((item) => (
          <View
            key={item.id}
            style={[
              styles.messageWrapper,
              item.sender === "user" ? styles.userWrapper : styles.assistantWrapper,
            ]}
          >
            {item.sender === "assistant" && (
              <View style={styles.aiAvatar}>
                <Ionicons color={colors.goldAccent} name="sparkles" size={13} />
              </View>
            )}

            <View
              style={[
                styles.bubble,
                item.sender === "user" ? styles.userBubble : styles.assistantBubble,
              ]}
            >
              <Text style={item.sender === "user" ? styles.userText : styles.assistantText}>
                {item.text}
              </Text>

              {/* Suggestions de lieux */}
              {item.places && item.places.length > 0 && (
                <View style={styles.actionsContainer}>
                  <Text style={styles.actionSectionTitle}>Lieux recommandés :</Text>
                  {item.places.map((place: PlaceSuggestion, pIdx: number) => (
                    <View key={pIdx} style={styles.placeCard}>
                      <View style={styles.placeHeader}>
                        <Ionicons color={colors.goldAccent} name="location" size={16} />
                        <Text style={styles.placeTitle}>{place.name}</Text>
                      </View>
                      {place.description ? (
                        <Text style={styles.placeDesc}>{place.description}</Text>
                      ) : null}
                      {place.address ? (
                        <Text style={styles.placeAddress}>📍 {place.address}</Text>
                      ) : null}

                      <Pressable
                        disabled={isLoraMode}
                        onPress={() => onSelectPlace(place.name, [place.longitude, place.latitude], place.address)}
                        style={({ pressed }) => [styles.mapActionBtn, isLoraMode && styles.sendBtnDisabled, pressed && styles.btnPressed]}
                      >
                        <Ionicons color="#FFFFFF" name="map" size={15} />
                        <Text style={styles.mapActionBtnText}>Voir sur la carte</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              {/* Liens externes de secours */}
              {item.externalLinks && item.externalLinks.length > 0 && (
                <View style={styles.actionsContainer}>
                  <Text style={styles.actionSectionTitle}>Liens utiles pour votre recherche :</Text>
                  {item.externalLinks.map((link, lIdx: number) => (
                    <View key={lIdx} style={styles.linkCard}>
                      <View style={styles.linkHeader}>
                        <Ionicons color="#15803D" name="globe-outline" size={16} />
                        <Text style={styles.linkTitle}>{link.title}</Text>
                      </View>
                      {link.description ? (
                        <Text style={styles.linkDesc}>{link.description}</Text>
                      ) : null}

                      <Pressable
                        disabled={isLoraMode}
                        onPress={() => void handleOpenLink(link.url)}
                        style={({ pressed }) => [styles.linkActionBtn, isLoraMode && styles.sendBtnDisabled, pressed && styles.btnPressed]}
                      >
                        <Ionicons color="#FFFFFF" name="open-outline" size={14} />
                        <Text style={styles.linkActionBtnText}>Ouvrir le lien</Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.bubbleFooter}>
                {item.provider && item.sender === "assistant" && (
                  <Text style={styles.providerBadge}>
                    {item.provider === "gemini"
                      ? "⚡ Google Gemini"
                      : item.provider === "openai"
                      ? "🧠 OpenAI"
                      : item.provider === "grok"
                      ? "𝕏 Grok"
                      : "🛡️ Connecteo Local"}
                  </Text>
                )}
                <Text style={styles.timestamp}>{item.timestamp}</Text>
              </View>
            </View>
          </View>
        ))}

        {loading && (
          <View style={[styles.messageWrapper, styles.assistantWrapper]}>
            <View style={styles.aiAvatar}>
              <Ionicons color={colors.goldAccent} name="sparkles" size={13} />
            </View>
            <View style={[styles.bubble, styles.assistantBubble, styles.loadingBubble]}>
              <ActivityIndicator color={colors.goldAccent} size="small" />
              <Text style={styles.loadingText}>L&apos;assistant recherche pour vous…</Text>
            </View>
          </View>
        )}
      </ScrollView>

      {/* ── Champ de Saisie Clair ── */}
      <View style={[styles.composer, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput
          multiline
          blurOnSubmit={false}
          editable={!isLoraMode}
          onChangeText={setInputText}
          onSubmitEditing={() => {
            const value = inputText.replace(/\r\n/g, "\n").trim();
            if (value) {
              void handleSend(value);
            }
          }}
          placeholder="Posez une question ou cherchez un lieu…"
          placeholderTextColor="#94A3B8"
          style={styles.composerInput}
          textAlignVertical="top"
          value={inputText}
          returnKeyType="default"
        />
        <Pressable
          disabled={!inputText.trim() || loading || isLoraMode}
          onPress={() => void handleSend(inputText)}
          style={[styles.sendBtn, (!inputText.trim() || loading || isLoraMode) && styles.sendBtnDisabled]}
        >
          <Ionicons color="#FFFFFF" name="arrow-up" size={18} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 0,
    backgroundColor: colors.background,
  },
  header: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 820,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  aiBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#EAF0FF",
    borderWidth: 1,
    borderColor: "#C7D7FE",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    flexShrink: 1,
  },
  headerSubtitle: {
    color: colors.textMuted,
    fontSize: 11,
    flexShrink: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },
  messagesContainer: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 820,
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 14,
    paddingBottom: 24,
  },
  emptyState: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 620,
    alignItems: "center",
    paddingVertical: 36,
    paddingHorizontal: 12,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#EAF0FF",
    borderWidth: 1,
    borderColor: "#C7D7FE",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    marginBottom: 20,
  },
  quickChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },
  quickChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  quickChipText: {
    color: colors.goldAccent,
    fontSize: 12,
    fontWeight: "600",
  },
  messageWrapper: {
    flexDirection: "row",
    gap: 8,
    maxWidth: "100%",
  },
  userWrapper: {
    justifyContent: "flex-end",
    alignSelf: "flex-end",
    maxWidth: "85%",
  },
  assistantWrapper: {
    justifyContent: "flex-start",
    alignSelf: "flex-start",
    maxWidth: "92%",
  },
  aiAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#EAF0FF",
    borderWidth: 1,
    borderColor: "#C7D7FE",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  bubble: {
    borderRadius: 16,
    padding: 13,
  },
  userBubble: {
    backgroundColor: colors.gold,
    borderBottomRightRadius: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
    elevation: 1,
  },
  assistantBubble: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  userText: {
    color: "#FFFFFF",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
  },
  assistantText: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  loadingBubble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: 13,
    fontStyle: "italic",
  },
  offlineNotice: {
    alignItems: "center",
    alignSelf: "center",
    width: "100%",
    maxWidth: 820,
    backgroundColor: "#EEF2FF",
    flexDirection: "row",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#C7D7FE",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  offlineNoticeText: { color: colors.goldAccent, flex: 1, fontSize: 12, lineHeight: 17 },
  bubbleFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    gap: 10,
  },
  providerBadge: {
    color: colors.goldAccent,
    fontSize: 10,
    fontWeight: "600",
  },
  timestamp: {
    color: "#94A3B8",
    fontSize: 10,
    textAlign: "right",
    flex: 1,
  },
  actionsContainer: {
    marginTop: 12,
    gap: 8,
  },
  actionSectionTitle: {
    color: colors.goldAccent,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginTop: 4,
  },
  placeCard: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  placeHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  placeTitle: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  placeDesc: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
  },
  placeAddress: {
    color: colors.textMuted,
    fontSize: 11,
  },
  mapActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.gold,
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 6,
  },
  mapActionBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
  linkCard: {
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  linkHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  linkTitle: {
    color: "#166534",
    fontSize: 13,
    fontWeight: "700",
  },
  linkDesc: {
    color: "#374151",
    fontSize: 12,
    lineHeight: 16,
  },
  linkActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#15803D",
    borderRadius: 8,
    paddingVertical: 8,
    marginTop: 6,
  },
  linkActionBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  btnPressed: {
    opacity: 0.8,
  },
  composer: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 820,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
    color: colors.text,
    fontSize: 14,
    maxHeight: 120,
    minHeight: 42,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
});
