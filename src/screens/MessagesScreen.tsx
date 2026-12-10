import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, BackHandler, FlatList, KeyboardAvoidingView, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from "react-native";

import { useMessages } from "@/hooks";
import { useConversations } from "@/hooks/useConversations";
import { messagingService, type DirectoryUser, type MessageWithSender } from "@/services/messaging";
import { useAuth } from "../context/AuthContext";
import { useNetwork } from "../context/NetworkContext";
import { colors } from "../theme";

type Filter = "all" | "unread" | "archive";

export function MessagesScreen({
  onUrgence,
  signedIn,
  onSignIn,
}: {
  onUrgence: () => void;
  signedIn: boolean;
  onSignIn: () => void;
}) {
  const { isLoraMode, pendingMessages } = useNetwork();
  const {
    conversations,
    loading: conversationsLoading,
    error: conversationsError,
    refetch: refetchConversations,
    resetUnread,
  } = useConversations();

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [selectedName, setSelectedName] = useState("Conversation");
  const [composing, setComposing] = useState(false);
  const [people, setPeople] = useState<DirectoryUser[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [personQuery, setPersonQuery] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [refreshing, setRefreshing] = useState(false);

  const closeConversation = useCallback(() => {
    if (selectedConversationId) {
      resetUnread(selectedConversationId);
      setSelectedConversationId(null);
      return true;
    }
    if (composing) {
      setComposing(false);
      setPersonQuery("");
      setPeople([]);
      return true;
    }
    return false;
  }, [composing, resetUnread, selectedConversationId]);

  useFocusEffect(
    useCallback(() => {
      const onHardwareBack = () => closeConversation();
      const sub = BackHandler.addEventListener("hardwareBackPress", onHardwareBack);
      return () => sub.remove();
    }, [closeConversation]),
  );

  const visible = useMemo(() => conversations.filter((item) => {
    if (!item.last_message_content?.trim()) return false;
    const matchesQuery = `${item.other_user_name} ${item.last_message_content}`.toLowerCase().includes(query.toLowerCase());
    const matchesFilter = filter === "all" || (filter === "unread" && item.unread_count > 0) || (filter === "archive" && false);
    return matchesQuery && matchesFilter;
  }), [conversations, filter, query]);

  useEffect(() => {
    if (!signedIn || !composing) {
      setPeople([]);
      setSearchError(null);
      return;
    }
    const term = personQuery.trim();
    if (!term) {
      setPeople([]);
      setSearchError(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      void messagingService.searchPeople(term).then((found) => {
        if (!cancelled) {
          setPeople(found);
          setSearchError(null);
        }
      }).catch((error: unknown) => {
        if (!cancelled) {
          setPeople([]);
          setSearchError(error instanceof Error ? error.message : "Recherche impossible");
        }
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [composing, personQuery, signedIn]);

  const openConversation = (id: string, name: string) => {
    setSelectedName(name || "Conversation");
    setSelectedConversationId(id);
    setComposing(false);
    setPersonQuery("");
    setPeople([]);
  };

  const startWithPerson = async (person: DirectoryUser) => {
    const name = person.username || person.email || "Conversation";
    try {
      const id = await messagingService.getOrCreateConversation(person.id);
      openConversation(id, name);
      void refetchConversations();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Impossible d'ouvrir la conversation.";
      Alert.alert("Discussion", message);
    }
  };

  const handleSelectConversation = useCallback((conversationId: string, name: string) => {
    setSelectedName(name || "Conversation");
    setSelectedConversationId(conversationId);
    resetUnread(conversationId);
  }, [resetUnread]);

  const handlePullToRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetchConversations();
    setRefreshing(false);
  }, [refetchConversations]);

  if (signedIn && composing) {
    return (
      <View style={styles.container}>
        {isLoraMode && (
          <View style={styles.offlineNotice}>
            <Text style={styles.offlineNoticeText}>
              Mode réduit : les messages sont enregistrés sur cet appareil ({pendingMessages} en attente). Ils seront synchronisés au retour d’Internet. Aucune radio LoRa n’est connectée.
            </Text>
          </View>
        )}
        <View style={styles.chatHeader}>
          <Pressable onPress={() => closeConversation()} accessibilityLabel="Retour">
            <Ionicons color={colors.text} name="arrow-back" size={23} />
          </Pressable>
          <Text style={styles.chatName}>Nouvelle discussion</Text>
        </View>
        <View style={styles.search}>
          <Ionicons color={colors.textMuted} name="search" size={18} />
          <TextInput
            autoFocus
            onChangeText={setPersonQuery}
            placeholder="Email ou nom d'utilisateur"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            value={personQuery}
          />
        </View>
        <FlatList
          data={people}
          keyExtractor={(item) => item.id}
          style={styles.conversationList}
          contentContainerStyle={styles.list}
          renderItem={({ item: person }) => {
            const label = person.username || person.email || "Utilisateur";
            return (
              <Pressable onPress={() => void startWithPerson(person)} style={styles.conversation}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{label.slice(0, 2).toUpperCase()}</Text>
                </View>
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={styles.name}>{label}</Text>
                  <Text numberOfLines={1} style={styles.preview}>{person.email ?? ""}</Text>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <Text style={styles.emptySubtext}>
              {!personQuery.trim()
                ? "Saisissez un email ou un nom"
                : searchError ?? "Aucun compte trouvé"}
            </Text>
          }
        />
      </View>
    );
  }

  if (signedIn && selectedConversationId) {
    const conv = conversations.find((c) => c.id === selectedConversationId);
    return (
      <ChatScreen
        conversationId={selectedConversationId}
        conversationName={conv?.other_user_name || selectedName}
        conversationAvatar={conv?.other_user_avatar ?? null}
        onBack={() => {
          closeConversation();
        }}
        onMarkedRead={() => resetUnread(selectedConversationId)}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Messages</Text>
      <Pressable onPress={onUrgence} style={styles.urgence}>
        <View style={styles.urgenceIcon}>
          <Ionicons color="#fff" name="warning-outline" size={22} />
        </View>
        <View style={styles.flex}>
          <Text style={styles.urgenceTitle}>Urgence — SOS</Text>
          <Text style={styles.preview}>Appuyez pour alerter les secours et vos proches</Text>
        </View>
        <View style={styles.dot} />
      </Pressable>
      {signedIn ? (
        <>
          <View style={styles.search}>
            <Ionicons color={colors.textMuted} name="search" size={18} />
            <TextInput
              onChangeText={setQuery}
              placeholder="Rechercher un contact ou un message…"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              value={query}
            />
          </View>
          <View style={styles.filters}>
            {(["all", "unread", "archive"] as Filter[]).map((item) => (
              <Pressable
                key={item}
                onPress={() => setFilter(item)}
                style={[styles.filter, filter === item && styles.filterActive]}
              >
                <Text style={[styles.filterText, filter === item && styles.filterTextActive]}>
                  {item === "all" ? "Toutes" : item === "unread" ? "Non lues" : "Archives"}
                </Text>
              </Pressable>
            ))}
          </View>
          <FlatList
            data={visible}
            keyExtractor={(item) => item.id}
            style={styles.conversationList}
            renderItem={({ item: conv }) => (
              <Pressable
                onPress={() => handleSelectConversation(conv.id, conv.other_user_name)}
                style={styles.conversation}
              >
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {conv.other_user_avatar
                      ? conv.other_user_name.charAt(0)
                      : conv.other_user_name.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
                  </Text>
                </View>
                <View style={styles.flex}>
                  <View style={styles.row}>
                    <Text numberOfLines={1} style={styles.name}>{conv.other_user_name}</Text>
                    <Text style={styles.time}>
                      {conv.last_message_at ? formatTime(conv.last_message_at) : ''}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={styles.preview}>
                    {conv.last_message_content || 'Nouvelle conversation'}
                  </Text>
                </View>
                {conv.unread_count > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {conv.unread_count > 99 ? '99+' : conv.unread_count}
                    </Text>
                  </View>
                )}
              </Pressable>
            )}
            refreshControl={
              <RefreshControl
                refreshing={refreshing || conversationsLoading}
                onRefresh={handlePullToRefresh}
                colors={['#d6c98f']}
              />
            }
            ListEmptyComponent={
              conversationsLoading ? (
                <View style={styles.loading}>
                  <Text style={styles.loadingText}>Chargement…</Text>
                </View>
              ) : conversationsError ? (
                <View style={styles.error}>
                  <Text style={styles.errorText}>{conversationsError}</Text>
                  <Pressable onPress={handlePullToRefresh} style={styles.retryBtn}>
                    <Text style={styles.retryText}>Réessayer</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.empty}>
                  <Ionicons color={colors.textMuted} name="chatbubble-outline" size={48} />
                  <Text style={styles.emptyText}>Aucune conversation</Text>
                  <Text style={styles.emptySubtext}>
                    {filter === "unread"
                      ? "Aucun message non lu"
                      : filter === "archive"
                        ? "Aucune conversation archivée"
                        : "Appuyez sur + pour écrire à quelqu'un"}
                  </Text>
                </View>
              )
            }
            contentContainerStyle={styles.list}
          />
          <Pressable onPress={() => setComposing(true)} style={styles.plus} accessibilityLabel="Nouvelle discussion">
            <Ionicons color="#111114" name="add" size={26} />
          </Pressable>
        </>
      ) : (
        <View style={styles.locked}>
          <Ionicons color={colors.goldAccent} name="lock-closed-outline" size={22} />
          <Text style={styles.lockedTitle}>Connectez-vous pour voir vos messages</Text>
          <Text style={styles.preview}>Les conversations sont liées à votre compte. Les alertes et le SOS restent disponibles.</Text>
          <Pressable onPress={onSignIn} style={styles.signIn}>
            <Text style={styles.signInText}>Se connecter</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function ChatScreen({
  conversationId,
  conversationName,
  conversationAvatar,
  onBack,
  onMarkedRead,
}: {
  conversationId: string;
  conversationName: string;
  conversationAvatar: string | null;
  onBack: () => void;
  onMarkedRead?: () => void;
}) {
  const { isLoraMode, queueLoraMessage } = useNetwork();
  const {
    messages,
    loading,
    loadingMore,
    error,
    hasMore,
    failedMessages,
    sendMessage,
    retryFailedMessage,
    removeFailedMessage,
    markAsRead,
    loadMore,
    refetch
  } = useMessages(conversationId);
  const { session } = useAuth();
  const currentUserId = session?.user.id ?? null;
  const [text, setText] = useState("");
  const endReachedRef = useRef(false);

  useEffect(() => {
    void markAsRead().then(() => onMarkedRead?.());
  }, [markAsRead, onMarkedRead]);

  const handleSend = useCallback(async () => {
    const value = text.trim();
    if (!value) return;
    setText("");
    try {
      await sendMessage(value);
      if (isLoraMode) queueLoraMessage(value);
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  }, [isLoraMode, queueLoraMessage, text, sendMessage]);

  const handleRetryFailed = useCallback(async (optimisticId: string) => {
    try {
      await retryFailedMessage(optimisticId);
    } catch (err) {
      console.error('Retry failed:', err);
    }
  }, [retryFailedMessage]);

  const handleRemoveFailed = useCallback((optimisticId: string) => {
    removeFailedMessage(optimisticId);
  }, [removeFailedMessage]);

  const handleLoadMore = useCallback(() => {
    if (!loadingMore && hasMore && !endReachedRef.current) {
      endReachedRef.current = true;
      loadMore();
      setTimeout(() => { endReachedRef.current = false; }, 1000);
    }
  }, [loadMore, loadingMore, hasMore]);

  const renderMessage = useCallback(({ item: message }: { item: MessageWithSender }) => {
    const isMine = !!currentUserId && message.sender_id === currentUserId;
    const isFailed = message.status === 'failed';
    const failedInfo = failedMessages.find(f => f.optimisticId === message.id);

    return (
      <View
        style={[
          styles.bubble,
          isMine ? styles.mine : styles.theirs,
          isFailed && styles.failed,
        ]}
      >
        <Text style={isMine ? styles.messageMine : styles.message}>{message.content}</Text>
        <View style={styles.metaContainer}>
          <Text style={isMine ? styles.metaMine : styles.meta}>
            {formatTime(message.created_at)}
            {isMine ? ` · ${message.status === 'pending' ? 'en attente' : message.status === 'sent' ? 'envoyé' : message.status === 'delivered' ? 'distribué' : message.status === 'read' ? 'lu' : message.status === 'failed' ? 'échoué' : ''}` : ''}
          </Text>
          {isFailed && failedInfo && (
            <View style={styles.failedActions}>
              <Text style={styles.failedText}>⚠ {failedInfo.error}</Text>
              <View style={styles.failedButtons}>
                <Pressable onPress={() => handleRetryFailed(message.id)} style={styles.failedRetryBtn}>
                  <Text style={styles.failedRetryBtnText}>Renvoyer</Text>
                </Pressable>
                <Pressable onPress={() => handleRemoveFailed(message.id)} style={styles.failedDismissBtn}>
                  <Text style={styles.failedDismissBtnText}>Ignorer</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  }, [failedMessages, handleRetryFailed, handleRemoveFailed, currentUserId]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
      keyboardVerticalOffset={0}
    >
      <View style={styles.chatHeader}>
        <Pressable onPress={onBack}>
          <Ionicons color={colors.text} name="arrow-back" size={23} />
        </Pressable>
        <View style={styles.avatarSmall}>
          <Text style={styles.avatarText}>
            {conversationAvatar
              ? conversationName.charAt(0)
              : conversationName.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={styles.chatName}>{conversationName}</Text>
      </View>
      <FlatList
        data={messages}
        inverted
        keyExtractor={(item, index) => item?.id ?? `msg-${index}`}
        renderItem={renderMessage}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loadingMore ? <View style={styles.loadMore}><Text style={styles.loadMoreText}>Chargement…</Text></View> : null}
        ListEmptyComponent={
          // Pas de scaleY:-1 ici : avec la New Architecture, inverted + emptyInverted
          // affichait le texte à l’envers au démarrage d’une conversation.
          loading ? (
            <View style={styles.loading}>
              <Text style={styles.loadingText}>Chargement…</Text>
            </View>
          ) : error ? (
            <View style={styles.error}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable onPress={refetch} style={styles.retryBtn}>
                <Text style={styles.retryText}>Réessayer</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>Aucun message</Text>
              <Text style={styles.emptySubtext}>Envoyez le premier message !</Text>
            </View>
          )
        }
        contentContainerStyle={messages.length === 0 ? styles.messagesEmpty : styles.messages}
      />
      <View style={styles.composer}>
        <TextInput
          onChangeText={setText}
          onSubmitEditing={handleSend}
          placeholder="Écrire un message…"
          placeholderTextColor={colors.textMuted}
          style={styles.input}
          value={text}
        />
        <Pressable onPress={handleSend} style={styles.send} disabled={!text.trim()}>
          <Ionicons color={text.trim() ? "#111114" : colors.textMuted} name="send" size={18} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `${minutes}min`;
  if (hours < 24) return `${hours}h`;
  if (days < 7) return `${days}j`;
  return date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  offlineNotice: { backgroundColor: "rgba(214,201,143,0.12)", borderColor: "rgba(214,201,143,0.35)", borderRadius: 10, borderWidth: 1, marginBottom: 10, padding: 10 },
  offlineNoticeText: { color: colors.goldAccent, fontSize: 11, lineHeight: 16 },
  flex: { flex: 1 },
  title: { color: colors.text, fontSize: 27, fontWeight: "700", marginTop: 18, marginBottom: 14 },
  search: { alignItems: "center", backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 10, paddingLeft: 15 },
  input: { color: colors.text, flex: 1, fontSize: 14, paddingVertical: 13 },
  filters: { flexDirection: "row", gap: 8, paddingVertical: 14 },
  filter: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 999, borderWidth: 1, paddingHorizontal: 15, paddingVertical: 8 },
  filterActive: { backgroundColor: colors.gold },
  filterText: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  filterTextActive: { color: "#111114" },
  list: { gap: 8, paddingBottom: 100 },
  urgence: { alignItems: "center", backgroundColor: "rgba(196,30,30,0.22)", borderColor: "rgba(255,100,100,0.35)", borderRadius: 16, flexDirection: "row", gap: 12, marginBottom: 8, padding: 15 },
  urgenceIcon: { alignItems: "center", backgroundColor: "#c41e1e", borderRadius: 25, height: 48, justifyContent: "center", width: 48 },
  urgenceTitle: { color: colors.danger, fontSize: 14, fontWeight: "700" },
  preview: { color: colors.textMuted, fontSize: 12, marginTop: 4 },
  dot: { backgroundColor: colors.danger, borderRadius: 5, height: 10, width: 10 },
  conversation: { alignItems: "center", backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 16, borderWidth: 1, flexDirection: "row", gap: 12, padding: 14 },
  avatar: { alignItems: "center", backgroundColor: "#EAF0FF", borderColor: "#C7D7FE", borderRadius: 25, borderWidth: 1, height: 48, justifyContent: "center", width: 48 },
  avatarSmall: { alignItems: "center", backgroundColor: "#EAF0FF", borderRadius: 20, height: 40, justifyContent: "center", marginHorizontal: 12, width: 40 },
  avatarText: { color: colors.goldAccent, fontWeight: "700", fontSize: 16 },
  row: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  name: { color: colors.text, flex: 1, fontSize: 14, fontWeight: "700" },
  time: { color: colors.textMuted, fontSize: 10, marginLeft: 6 },
  badge: { alignItems: "center", backgroundColor: colors.goldAccent, borderRadius: 11, height: 22, justifyContent: "center", minWidth: 22 },
  badgeText: { color: "#111114", fontSize: 11, fontWeight: "700" },
  chatHeader: { alignItems: "center", borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: "row", paddingBottom: 13, paddingTop: 18 },
  chatName: { color: colors.text, fontSize: 16, fontWeight: "700" },
  messages: { gap: 10, paddingVertical: 18 },
  messagesEmpty: { flexGrow: 1, justifyContent: "center", paddingVertical: 18 },
  bubble: { borderRadius: 16, maxWidth: "82%", padding: 12 },
  mine: { alignSelf: "flex-end", backgroundColor: "#EAF0FF" },
  theirs: { alignSelf: "flex-start", backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderWidth: 1 },
  failed: { borderWidth: 2, borderColor: colors.danger },
  message: { color: colors.text, fontSize: 14, lineHeight: 19 },
  messageMine: { color: "#111114", fontSize: 14, lineHeight: 19 },
  meta: { color: colors.textMuted, fontSize: 10, marginTop: 5, textAlign: "right" },
  metaMine: { color: "rgba(17,17,20,0.55)", fontSize: 10, marginTop: 5, textAlign: "right" },
  metaContainer: { gap: 4 },
  failedActions: { marginTop: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,100,100,0.3)', gap: 8 },
  failedText: { color: colors.danger, fontSize: 10, fontWeight: "600" },
  failedButtons: { flexDirection: "row", gap: 8 },
  failedRetryBtn: { backgroundColor: colors.gold, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 6 },
  failedRetryBtnText: { color: "#111114", fontWeight: "700", fontSize: 11 },
  failedDismissBtn: { backgroundColor: '#F2F4F7', paddingHorizontal: 16, paddingVertical: 6, borderRadius: 6 },
  failedDismissBtnText: { color: colors.textMuted, fontWeight: "600", fontSize: 11 },
  composer: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: 14, borderWidth: 1, flexDirection: "row", marginBottom: 96, paddingLeft: 13 },
  send: { alignItems: "center", backgroundColor: colors.gold, borderRadius: 19, height: 38, justifyContent: "center", margin: 4, width: 38 },
  conversationList: { flex: 1 },
  plus: { alignItems: "center", backgroundColor: colors.gold, borderRadius: 24, bottom: 16, elevation: 4, height: 48, justifyContent: "center", position: "absolute", right: 4, width: 48 },
  loading: { alignItems: "center", paddingVertical: 40 },
  loadingText: { color: colors.textMuted, fontSize: 14 },
  error: { alignItems: "center", paddingVertical: 40, gap: 12 },
  errorText: { color: colors.danger, fontSize: 14, textAlign: "center" },
  retryBtn: { backgroundColor: colors.gold, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  retryText: { color: "#111114", fontWeight: "700" },
  empty: { alignItems: "center", paddingVertical: 60, gap: 8 },
  emptyText: { color: colors.textMuted, fontSize: 16, fontWeight: "600" },
  emptySubtext: { color: colors.textMuted, fontSize: 12 },
  loadMore: { alignItems: "center", paddingVertical: 10 },
  loadMoreText: { color: colors.textMuted, fontSize: 12 },
  locked: { alignItems: "flex-start", backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: 16, borderWidth: 1, gap: 8, marginTop: 14, padding: 16 },
  lockedTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  signIn: { alignItems: "center", backgroundColor: colors.gold, borderRadius: 11, marginTop: 6, paddingHorizontal: 16, paddingVertical: 12 },
  signInText: { color: "#111114", fontSize: 13, fontWeight: "700" },
});
