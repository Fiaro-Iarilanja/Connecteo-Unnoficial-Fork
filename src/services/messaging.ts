import { isJwtKeyError, JWT_MISMATCH_MESSAGE } from '@/lib/jwtErrors';
import { getDataAccessToken, supabase, supabaseAuth, Tables } from '@/lib/supabase';
import { ensureProfile } from '@/services/auth';

export type ConversationWithDetails = {
  id: string;
  other_user_id: string;
  other_user_name: string;
  other_user_avatar: string | null;
  last_message_content: string | null;
  last_message_at: string | null;
  last_message_status: Tables['messages']['Row']['status'] | null;
  unread_count: number;
};

export type MessageWithSender = Omit<Tables['messages']['Row'], 'status'> & {
  sender_name?: string;
  sender_avatar?: string | null;
  status: Tables['messages']['Row']['status'] | 'failed';
};

export type DirectoryUser = {
  id: string;
  username: string | null;
  email: string | null;
};

export type SendMessageResult = {
  message: Tables['messages']['Row'];
  optimisticId: string;
};

// Custom error classes
export class MessagingError extends Error {
  constructor(
    message: string,
    public code: string,
    public originalError?: unknown
  ) {
    super(message);
    this.name = 'MessagingError';
  }
}

export class NetworkError extends MessagingError {
  constructor(message: string, originalError?: Error) {
    super(message, 'NETWORK_ERROR', originalError);
    this.name = 'NetworkError';
  }
}

export class NotAuthenticatedError extends MessagingError {
  constructor(message = 'Utilisateur non authentifié', originalError?: Error) {
    super(message, 'NOT_AUTHENTICATED', originalError);
    this.name = 'NotAuthenticatedError';
  }
}

export class ConversationNotFoundError extends MessagingError {
  constructor(message = 'Conversation introuvable', originalError?: Error) {
    super(message, 'CONVERSATION_NOT_FOUND', originalError);
    this.name = 'ConversationNotFoundError';
  }
}

export class MessageSendError extends MessagingError {
  constructor(message: string, originalError?: Error) {
    super(message, 'MESSAGE_SEND_FAILED', originalError);
    this.name = 'MessageSendError';
  }
}

export class RealtimeConnectionError extends MessagingError {
  constructor(message: string, originalError?: Error) {
    super(message, 'REALTIME_CONNECTION_ERROR', originalError);
    this.name = 'RealtimeConnectionError';
  }
}

function matchesPerson(person: DirectoryUser, needle: string) {
  const name = (person.username ?? "").toLocaleLowerCase();
  const email = (person.email ?? "").toLocaleLowerCase();
  const local = email.split("@")[0] ?? "";
  return name.includes(needle) || email.includes(needle) || local.includes(needle);
}

function handleRpcError(error: any, defaultMessage: string): never {
  if (isJwtKeyError(error)) {
    throw new NotAuthenticatedError(JWT_MISMATCH_MESSAGE, error);
  }
  if (error?.message?.includes('JWT') || error?.message?.includes('auth')) {
    throw new NotAuthenticatedError(defaultMessage, error);
  }
  if (error?.message?.includes('network') || error?.message?.includes('fetch')) {
    throw new NetworkError(defaultMessage, error);
  }
  if (error?.message?.includes('conversation') || error?.code === 'PGRST116') {
    throw new ConversationNotFoundError(defaultMessage, error);
  }
  throw new MessagingError(
    error?.message || defaultMessage,
    error?.code || 'UNKNOWN_ERROR',
    error
  );
}

class MessagingService {
  private realtimeChannels: Map<string, ReturnType<typeof supabase.channel>> = new Map();

  async searchPeople(query: string): Promise<DirectoryUser[]> {
    const term = query.trim().replace(/[%_\\,]/g, "");
    if (!term) return [];
    const needle = term.toLocaleLowerCase();

    const { data, error } = await supabase.rpc("search_users", { p_query: term });
    if (!error) {
      return ((data ?? []) as DirectoryUser[]).filter((person) => matchesPerson(person, needle));
    }

    const missing = error.code === "PGRST202" || /search_users/i.test(error.message ?? "");
    if (!missing) handleRpcError(error, "Impossible de chercher un utilisateur");

    // Fallback si le SQL n'est pas encore appliqué : lecture directe (soumise au RLS).
    const { data: authData } = await supabaseAuth.auth.getUser();
    const pattern = `%${term}%`;
    let directoryQuery = supabase
      .from("users")
      .select("id, username, email")
      .or(`username.ilike.${pattern},email.ilike.${pattern}`)
      .limit(20);
    if (authData.user?.id) {
      directoryQuery = directoryQuery.neq("id", authData.user.id);
    }
    const { data: rows, error: fallbackError } = await directoryQuery;
    if (fallbackError) handleRpcError(fallbackError, "Impossible de chercher un utilisateur");

    const merged = new Map<string, DirectoryUser>();
    for (const row of rows ?? []) {
      const person = row as DirectoryUser;
      if (matchesPerson(person, needle)) merged.set(person.id, person);
    }
    if (merged.size > 0) return [...merged.values()];

    throw new MessagingError(
      "La recherche serveur n'est pas installée. Exécutez supabase/start_conversation.sql dans Supabase.",
      "SEARCH_SQL_MISSING",
      error,
    );
  }

  async getOrCreateConversation(otherUserId: string): Promise<string> {
    const { data, error } = await supabase.rpc('get_or_create_conversation', {
      other_user_id: otherUserId,
    });
    if (!error && data) return data as string;

    const detail = error?.message || 'Impossible de créer la conversation';
    if (/foreign key|fkey/i.test(detail)) {
      throw new MessagingError(
        "Compte non relié à la messagerie. Réexécutez supabase/start_conversation.sql puis reconnectez-vous.",
        error?.code || 'FK_ERROR',
        error,
      );
    }
    handleRpcError(error, detail);
  }

  async sendMessage(
    conversationId: string,
    content: string,
    optimisticId: string
  ): Promise<SendMessageResult> {
    // Garantit que le sender Cloud existe dans public.users avant l’insert
    const { data: authData } = await supabaseAuth.auth.getUser();
    if (authData.user) await ensureProfile(authData.user);

    const { data, error } = await supabase.rpc('send_message', {
      p_conversation_id: conversationId,
      p_content: content,
    });
    if (error) {
      const detail = error.message || "Échec de l'envoi du message";
      if (/messages_sender_id_fkey|foreign key|fkey/i.test(detail)) {
        throw new MessagingError(
          "Profil messagerie manquant ou FK encore liée à auth.users. Réexécutez supabase/hybrid_auth_test.sql sur l’école, puis reconnectez-vous.",
          error.code || 'FK_ERROR',
          error,
        );
      }
      handleRpcError(error, "Échec de l'envoi du message");
    }
    return { message: data, optimisticId };
  }

  async markDelivered(conversationId: string): Promise<number> {
    const { data, error } = await supabase.rpc('mark_messages_delivered', {
      p_conversation_id: conversationId,
    });
    if (error) handleRpcError(error, 'Impossible de marquer comme distribué');
    return data;
  }

  async markRead(conversationId: string): Promise<number> {
    const { data, error } = await supabase.rpc('mark_messages_read', {
      p_conversation_id: conversationId,
    });
    if (error) handleRpcError(error, 'Impossible de marquer comme lu');
    return data;
  }

  async getConversations(): Promise<ConversationWithDetails[]> {
    const { data, error } = await supabase.rpc('get_conversations_with_last_message');
    if (error) handleRpcError(error, 'Impossible de charger les conversations');
    return data || [];
  }

  async getMessages(
    conversationId: string,
    before?: string,
    limit = 50
  ): Promise<Tables['messages']['Row'][]> {
    const { data, error } = await supabase.rpc('get_messages_paginated', {
      p_conversation_id: conversationId,
      p_before: before || null,
      p_limit: limit,
    });
    if (error) handleRpcError(error, 'Impossible de charger les messages');
    return data || [];
  }

  async getUnreadCount(): Promise<number> {
    const { data, error } = await supabase.rpc('get_unread_count_total');
    if (error) handleRpcError(error, 'Impossible de charger le compteur');
    return data || 0;
  }

  subscribeToMessages(
    conversationId: string,
    onInsert: (message: Tables['messages']['Row']) => void,
    onUpdate: (message: Tables['messages']['Row']) => void,
    onError?: (error: MessagingError) => void
  ): () => void {
    const channelName = `conversation:${conversationId}`;
    // Ne jamais réutiliser un channel créé sans JWT (events filtrés par RLS)
    this.unsubscribe(channelName);

    const token = getDataAccessToken();
    supabase.realtime.setAuth(token ?? '');

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => onInsert(payload.new as Tables['messages']['Row'])
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => onUpdate(payload.new as Tables['messages']['Row'])
      )
      .subscribe((status, err) => {
        if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && onError) {
          onError(new RealtimeConnectionError('Erreur connexion temps réel', err ?? undefined));
        }
      });

    this.realtimeChannels.set(channelName, channel);

    return () => this.unsubscribe(channelName);
  }

  subscribeToConversations(
    onInsert: (conversation: Tables['conversations']['Row']) => void,
    onError?: (error: MessagingError) => void
  ): () => void {
    const channelName = 'conversations';
    this.unsubscribe(channelName);

    const token = getDataAccessToken();
    supabase.realtime.setAuth(token ?? '');

    const channel = supabase
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'conversations',
        },
        (payload) => onInsert(payload.new as Tables['conversations']['Row'])
      )
      .subscribe((status, err) => {
        if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && onError) {
          onError(new RealtimeConnectionError('Erreur connexion temps réel', err ?? undefined));
        }
      });

    this.realtimeChannels.set(channelName, channel);
    return () => this.unsubscribe(channelName);
  }

  private unsubscribe(channelName: string) {
    const channel = this.realtimeChannels.get(channelName);
    if (channel) {
      supabase.removeChannel(channel);
      this.realtimeChannels.delete(channelName);
    }
  }

  unsubscribeAll() {
    this.realtimeChannels.forEach((channel) => supabase.removeChannel(channel));
    this.realtimeChannels.clear();
  }
}

export const messagingService = new MessagingService();