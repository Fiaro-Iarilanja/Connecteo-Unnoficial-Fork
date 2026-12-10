import { useEffect, useState, useCallback, useRef } from 'react';
import { messagingService, type ConversationWithDetails, NetworkError, NotAuthenticatedError } from '@/services/messaging';
import { offlineQueue } from '@/services/offlineQueue';
import { useNetwork } from '@/context/NetworkContext';
import { supabaseAuth } from '@/lib/supabase';

function isAuthOrJwtError(err: unknown): boolean {
  return err instanceof NotAuthenticatedError;
}

export function useConversations() {
  const [conversations, setConversations] = useState<ConversationWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isConnected } = useNetwork();
  const retryCountRef = useRef(0);
  const wasConnectedRef = useRef(isConnected);
  const isConnectedRef = useRef(isConnected);
  const fetchRef = useRef<(isRetry?: boolean) => Promise<void>>(async () => {});
  isConnectedRef.current = isConnected;

  const fetchConversations = useCallback(async (isRetry = false) => {
    if (!isRetry) setLoading(true);
    try {
      setError(null);
      const data = await messagingService.getConversations();
      setConversations(data);
      retryCountRef.current = 0;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur de chargement';
      setError(message);

      // Auto-retry réseau uniquement — jamais JWT / auth (évite le clignotement)
      if (
        err instanceof NetworkError &&
        !isAuthOrJwtError(err) &&
        retryCountRef.current < 3 &&
        isConnectedRef.current
      ) {
        retryCountRef.current += 1;
        const attempt = retryCountRef.current;
        setTimeout(() => {
          void fetchRef.current(true);
        }, 2000 * attempt);
      }
    } finally {
      if (!isRetry) setLoading(false);
    }
  }, []);

  fetchRef.current = fetchConversations;

  useEffect(() => {
    let currentUserId: string | null = null;
    let unsubscribeRealtime: (() => void) | undefined;
    let cancelled = false;

    // Attendre la session Cloud avant le 1er fetch (token injecté côté école)
    void supabaseAuth.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      currentUserId = data.session?.user?.id || null;
      void fetchConversations();

      unsubscribeRealtime = messagingService.subscribeToConversations(
        (newConv) => {
          setConversations((prev) => {
            if (prev.some((c) => c.id === newConv.id)) return prev;
            return [
              {
                id: newConv.id,
                other_user_id: currentUserId && newConv.user1_id === currentUserId
                  ? newConv.user2_id
                  : newConv.user1_id,
                other_user_name: '',
                other_user_avatar: null,
                last_message_content: null,
                last_message_at: newConv.created_at,
                last_message_status: null,
                unread_count: 0,
              },
              ...prev,
            ];
          });
        },
        (realtimeError) => {
          console.warn('Realtime conversation error:', realtimeError.message);
        }
      );
    });

    // Fallback liste conversations si realtime HS256/ES256 échoue
    const poll = setInterval(() => {
      void fetchConversations(true);
    }, 6000);

    return () => {
      cancelled = true;
      unsubscribeRealtime?.();
      clearInterval(poll);
    };
  }, [fetchConversations]);

  // Relance uniquement au retour réseau (pas à chaque erreur)
  useEffect(() => {
    const justReconnected = isConnected && !wasConnectedRef.current;
    wasConnectedRef.current = isConnected;
    if (!justReconnected) return;

    void offlineQueue.processQueue(true);
    retryCountRef.current = 0;
    void fetchConversations(true);
  }, [isConnected, fetchConversations]);

  const addOptimisticConversation = useCallback((
    otherUserId: string,
    otherUserName: string,
    otherUserAvatar: string | null
  ) => {
    const tempId = `temp-${Date.now()}`;
    const newConv: ConversationWithDetails = {
      id: tempId,
      other_user_id: otherUserId,
      other_user_name: otherUserName,
      other_user_avatar: otherUserAvatar,
      last_message_content: null,
      last_message_at: new Date().toISOString(),
      last_message_status: null,
      unread_count: 0,
    };
    setConversations((prev) => [newConv, ...prev]);
    return tempId;
  }, []);

  const replaceOptimisticConversation = useCallback((
    tempId: string,
    realConversation: ConversationWithDetails
  ) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === tempId ? realConversation : c))
    );
  }, []);

  const updateLastMessage = useCallback((
    conversationId: string,
    content: string,
    status: ConversationWithDetails['last_message_status']
  ) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              last_message_content: content,
              last_message_at: new Date().toISOString(),
              last_message_status: status,
            }
          : c
      )
    );
  }, []);

  const incrementUnread = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId ? { ...c, unread_count: c.unread_count + 1 } : c
      )
    );
  }, []);

  const resetUnread = useCallback((conversationId: string) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === conversationId ? { ...c, unread_count: 0 } : c))
    );
  }, []);

  return {
    conversations,
    loading,
    error,
    retryCount: retryCountRef.current,
    refetch: () => fetchConversations(false),
    addOptimisticConversation,
    replaceOptimisticConversation,
    updateLastMessage,
    incrementUnread,
    resetUnread,
  };
}
