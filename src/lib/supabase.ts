import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type Session } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY");
}

const isServer = typeof window === "undefined" && Platform.OS === "web";

let dataAccessToken: string | null = null;

export function setDataAccessToken(token: string | null) {
  dataAccessToken = token;
  void supabase.realtime.setAuth(token ?? supabaseAnonKey);
}

export function getDataAccessToken() {
  return dataAccessToken;
}

export const supabaseAuth = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: isServer ? undefined : AsyncStorage,
    autoRefreshToken: !isServer,
    persistSession: !isServer,
    detectSessionInUrl: false,
    storageKey: "connecteo-auth-cloud",
  },
});

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
  global: {
    fetch: async (input, init = {}) => {
      const headers = new Headers(init.headers);
      if (dataAccessToken) {
        headers.set("Authorization", `Bearer ${dataAccessToken}`);
      }
      return fetch(input, { ...init, headers });
    },
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export function bindCloudSessionToDataClient(session: Session | null) {
  setDataAccessToken(session?.access_token ?? null);
}

if (!isServer) {
  AppState.addEventListener("change", (state) => {
    if (state === "active") void supabaseAuth.auth.startAutoRefresh();
    else void supabaseAuth.auth.stopAutoRefresh();
  });

  supabaseAuth.auth.onAuthStateChange((_event, session) => {
    bindCloudSessionToDataClient(session);
  });

  void supabaseAuth.auth.getSession().then(({ data }) => {
    bindCloudSessionToDataClient(data.session);
  });
}

export type Tables = {
  profiles: {
    Row: {
      id: string;
      name: string;
      avatar_url: string | null;
      push_token: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      id: string;
      name: string;
      avatar_url?: string | null;
      push_token?: string | null;
    };
    Update: {
      name?: string;
      avatar_url?: string | null;
      push_token?: string | null;
    };
  };
  conversations: {
    Row: {
      id: string;
      user1_id: string;
      user2_id: string;
      last_message_id: string | null;
      last_message_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      user1_id: string;
      user2_id: string;
    };
    Update: {
      last_message_id?: string | null;
      last_message_at?: string | null;
    };
  };
  messages: {
    Row: {
      id: string;
      conversation_id: string;
      sender_id: string;
      content: string;
      status: "pending" | "sent" | "delivered" | "read";
      created_at: string;
      updated_at: string;
    };
    Insert: {
      conversation_id: string;
      sender_id: string;
      content: string;
      status?: "pending" | "sent" | "delivered" | "read";
    };
    Update: {
      status?: "pending" | "sent" | "delivered" | "read";
    };
  };
  sos_alerts: {
    Row: {
      id: string;
      user_id: string;
      alert_type: string;
      message: string | null;
      latitude: number | null;
      longitude: number | null;
      accuracy: number | null;
      address: string | null;
      network_type: string | null;
      battery_level: number | null;
      metadata: Record<string, any>;
      status: "active" | "acknowledged" | "resolved" | "cancelled";
      acknowledged_by: string | null;
      acknowledged_at: string | null;
      resolved_at: string | null;
      created_at: string;
      updated_at: string;
    };
    Insert: {
      user_id: string;
      alert_type: string;
      message?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      accuracy?: number | null;
      address?: string | null;
      network_type?: string | null;
      battery_level?: number | null;
      metadata?: Record<string, any>;
      status?: "active" | "acknowledged" | "resolved" | "cancelled";
      acknowledged_by?: string | null;
      acknowledged_at?: string | null;
      resolved_at?: string | null;
    };
    Update: {
      status?: "active" | "acknowledged" | "resolved" | "cancelled";
      acknowledged_by?: string | null;
      acknowledged_at?: string | null;
      resolved_at?: string | null;
      message?: string | null;
      latitude?: number | null;
      longitude?: number | null;
      accuracy?: number | null;
      address?: string | null;
      network_type?: string | null;
      battery_level?: number | null;
      metadata?: Record<string, any>;
    };
  };
};
