import { useEffect, useState, useCallback, useRef } from 'react';
import { messagingService, type MessageWithSender, MessagingError, NetworkError, NotAuthenticatedError } from '@/services/messaging';
import { offlineQueue, type QueuedMessage } from '@/services/offlineQueue';
import { useNetwork } from '@/context/NetworkContext';
import { supabaseAuth } from '@/lib/supabase';

export type FailedMessage = {
  optimisticId: string;
  content: string;
  error: string;
  timestamp: number;
  retryCount: number;
};

export function useMessages(conversationId: string | undefined) {
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [failedMessages, setFailedMessages] = useState<Map<string, FailedMessage>>(new Map());
  const { isConnected } = useNetwork();

  const beforeCursor = useRef<string | null>(null);
  const isMounted = useRef(true);
  const optimisticMessages = useRef<Map<string, MessageWithSender>>(new Map());
  const currentUserIdRef = useRef<string | null>(null);
  const fetchRetryCount = useRef(0);

  useEffect(() => {
    isMounted.current = true;
    void supabaseAuth.auth.getSession().then(({ data }) => {
      currentUserIdRef.current = data.session?.user?.id || null;
    });
    const { data: sub } = supabaseAuth.auth.onAuthStateChange((_event, session) => {
      currentUserIdRef.current = session?.user?.id || null;
    });
    return () => {
      isMounted.current = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const fetchMessages = useCallback(async (reset = false, silent = false) => {
    if (!conversationId) return;
    if (reset && !silent) {
      setLoading(true);
      beforeCursor.current = null;
      setHasMore(true);
    } else if (!reset) {
      setLoadingMore(true);
    }
    if (!silent) setError(null);

    try {
      const data = await messagingService.getMessages(
        conversationId,
        reset ? undefined : beforeCursor.current || undefined,
        50
      );
      if (!isMounted.current) return;

      const enriched = (data ?? [])
        .filter((msg) => !!msg && typeof msg.id === "string")
        .map((msg) => ({
          ...msg,
          sender_name: msg.sender_id === currentUserIdRef.current ? "Vous" : "Contact",
        }));

      if (reset) {
        // Garde les optimistes locaux non encore confirmés
        setMessages((prev) => {
          const locals = prev.filter((m) => m.id.startsWith("local-"));
          return dedupeMessages([...locals, ...enriched]);
        });
        beforeCursor.current = data[data.length - 1]?.created_at || null;
        setHasMore(data.length === 50);
      } else {
        setMessages((prev) => dedupeMessages([...prev, ...enriched]));
        beforeCursor.current = data[data.length - 1]?.created_at || beforeCursor.current;
        setHasMore(data.length === 50);
      }

      fetchRetryCount.current = 0;
    } catch (err) {
      if (isMounted.current && !silent) {
        const message = err instanceof Error ? err.message : 'Erreur de chargement';
        setError(message);
        
        // Auto-retry for network errors
        if (err instanceof NetworkError && fetchRetryCount.current < 3 && isConnected) {
          fetchRetryCount.current++;
          setTimeout(() => fetchMessages(reset), 2000 * fetchRetryCount.current);
        }
      }
    } finally {
      if (isMounted.current) {
        if (!silent) setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [conversationId, isConnected]);

  useEffect(() => {
    if (!conversationId) return;
    void fetchMessages(true);

    const unsubscribe = messagingService.subscribeToMessages(
      conversationId,
      (newMsg) => {
        if (!newMsg?.id) return;

        let matchedOptimisticId: string | null = null;
        for (const [oid, om] of optimisticMessages.current) {
          if (om.sender_id === newMsg.sender_id && om.content === newMsg.content) {
            matchedOptimisticId = oid;
            break;
          }
        }
        if (matchedOptimisticId) optimisticMessages.current.delete(matchedOptimisticId);

        setMessages((prev) => {
          const without = prev.filter(
            (m) =>
              m.id !== newMsg.id &&
              m.id !== matchedOptimisticId &&
              !(m.id.startsWith("local-") && m.sender_id === newMsg.sender_id && m.content === newMsg.content),
          );
          return dedupeMessages([
            {
              ...newMsg,
              sender_name: newMsg.sender_id === currentUserIdRef.current ? "Vous" : "Contact",
            },
            ...without,
          ]);
        });
      },
      (updatedMsg) => {
        if (!updatedMsg?.id) return;
        setMessages((prev) =>
          prev.map((m) => (m.id === updatedMsg.id ? { ...m, status: updatedMsg.status } : m)),
        );
      },
      (realtimeError) => {
        console.warn("Realtime message error:", realtimeError.message);
      },
    );

    // Fallback : le realtime école refuse souvent le JWT Cloud → poll silencieux
    const poll = setInterval(() => {
      void fetchMessages(true, true);
    }, 3500);

    return () => {
      unsubscribe();
      clearInterval(poll);
    };
  }, [conversationId, fetchMessages]);

  const wasConnectedRef = useRef(isConnected);

  // Relance uniquement au retour réseau — pas à chaque erreur (évite le clignotement JWT)
  useEffect(() => {
    const justReconnected = isConnected && !wasConnectedRef.current;
    wasConnectedRef.current = isConnected;
    if (!justReconnected) return;

    void offlineQueue.processQueue(true);
    fetchRetryCount.current = 0;
    if (conversationId) {
      messagingService.markDelivered(conversationId).catch(console.error);
      void fetchMessages(true);
    }
  }, [isConnected, conversationId, fetchMessages]);

  const sendMessage = useCallback(
    async (content: string): Promise<string> => {
      if (!conversationId || !content.trim()) return '';

      let currentUserId = currentUserIdRef.current;
      if (!currentUserId) {
        const { data } = await supabaseAuth.auth.getSession();
        currentUserId = data.session?.user?.id || null;
        currentUserIdRef.current = currentUserId;
      }
      if (!currentUserId) return '';

      const optimisticId = `local-${Date.now()}`;
      const optimisticMsg: MessageWithSender = {
        id: optimisticId,
        conversation_id: conversationId,
        sender_id: currentUserId,
        content: content.trim(),
        status: 'pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        sender_name: 'Vous',
      };

      optimisticMessages.current.set(optimisticId, optimisticMsg);
      // Liste inverted = plus récents en tête
      setMessages((prev) => dedupeMessages([optimisticMsg, ...prev]));

      if (isConnected) {
        try {
          const { message } = await messagingService.sendMessage(
            conversationId,
            content.trim(),
            optimisticId
          );
          optimisticMessages.current.delete(optimisticId);
          setMessages((prev) =>
            dedupeMessages([
              { ...message, sender_name: "Vous" },
              ...prev.filter((m) => m.id !== optimisticId && m.id !== message.id),
            ]),
          );
          // Remove from failed if it was there
          setFailedMessages((prev) => {
            const next = new Map(prev);
            next.delete(optimisticId);
            return next;
          });
        } catch (err) {
          const errorMessage = err instanceof MessagingError 
            ? err.message 
            : err instanceof Error 
              ? err.message 
              : 'Échec de l\'envoi';
          
          setMessages((prev) =>
            prev.map((m) =>
              m.id === optimisticId ? { ...m, status: 'failed' } : m
            )
          );
          
          // Track failed message for retry
          setFailedMessages((prev) => {
            const next = new Map(prev);
            next.set(optimisticId, {
              optimisticId,
              content: content.trim(),
              error: errorMessage,
              timestamp: Date.now(),
              retryCount: 0,
            });
            return next;
          });
          
          // Queue for offline retry
          await offlineQueue.enqueue({
            id: optimisticId,
            conversationId,
            content: content.trim(),
            optimisticId,
          });
          
          throw err;
        }
      } else {
        // Offline - queue immediately
        await offlineQueue.enqueue({
          id: optimisticId,
          conversationId,
          content: content.trim(),
          optimisticId,
        });
        setFailedMessages((prev) => {
          const next = new Map(prev);
          next.set(optimisticId, {
            optimisticId,
            content: content.trim(),
            error: 'Hors ligne - en file d\'attente',
            timestamp: Date.now(),
            retryCount: 0,
          });
          return next;
        });
      }

      return optimisticId;
    },
    [conversationId, isConnected]
  );

  const retryFailedMessage = useCallback(
    async (optimisticId: string) => {
      const failed = failedMessages.get(optimisticId);
      if (!failed || !conversationId) return;

      // Update retry count
      setFailedMessages((prev) => {
        const next = new Map(prev);
        const updated = { ...failed, retryCount: failed.retryCount + 1 };
        next.set(optimisticId, updated);
        return next;
      });

      // Update message status to pending
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? { ...m, status: 'pending' } : m))
      );

      try {
        const { message } = await messagingService.sendMessage(
          conversationId,
          failed.content,
          optimisticId
        );
        setFailedMessages((prev) => {
          const next = new Map(prev);
          next.delete(optimisticId);
          return next;
        });
        setMessages((prev) =>
          dedupeMessages([
            { ...message, sender_name: "Vous" },
            ...prev.filter((m) => m.id !== optimisticId && m.id !== message.id),
          ]),
        );
      } catch (err) {
        const errorMessage = err instanceof MessagingError 
          ? err.message 
          : err instanceof Error 
            ? err.message 
            : 'Échec de l\'envoi';
        
        setMessages((prev) =>
          prev.map((m) => (m.id === optimisticId ? { ...m, status: 'failed' } : m))
        );
        setFailedMessages((prev) => {
          const next = new Map(prev);
          next.set(optimisticId, { ...failed, error: errorMessage });
          return next;
        });
        throw err;
      }
    },
    [conversationId, failedMessages]
  );

  const removeFailedMessage = useCallback(
    (optimisticId: string) => {
      setFailedMessages((prev) => {
        const next = new Map(prev);
        next.delete(optimisticId);
        return next;
      });
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
    },
    []
  );

  const markAsRead = useCallback(async () => {
    if (!conversationId) return;
    try {
      // delivered est optionnel (enum / RPC absente ne doit pas bloquer le "lu")
      await messagingService.markDelivered(conversationId).catch(() => 0);
      await messagingService.markRead(conversationId);
      const me = currentUserIdRef.current;
      setMessages((prev) =>
        prev.map((m) =>
          me && m.sender_id !== me && m.status !== 'failed' && m.status !== 'pending'
            ? { ...m, status: 'read' }
            : m
        )
      );
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  }, [conversationId]);

  const loadMore = useCallback(() => {
    if (!loadingMore && hasMore) {
      fetchMessages(false);
    }
  }, [fetchMessages, loadingMore, hasMore]);

  return {
    messages,
    loading,
    loadingMore,
    error,
    hasMore,
    failedMessages: Array.from(failedMessages.values()),
    sendMessage,
    retryFailedMessage,
    removeFailedMessage,
    markAsRead,
    loadMore,
    refetch: () => fetchMessages(true),
  };
}

function dedupeMessages(list: MessageWithSender[]): MessageWithSender[] {
  const seen = new Set<string>();
  const result: MessageWithSender[] = [];
  for (const msg of list) {
    if (!msg?.id || seen.has(msg.id)) continue;
    seen.add(msg.id);
    result.push(msg);
  }
  return result;
}