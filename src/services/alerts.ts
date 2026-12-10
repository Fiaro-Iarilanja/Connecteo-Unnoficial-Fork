import type { RealtimeChannel } from "@supabase/supabase-js";
import { getDataAccessToken, supabase } from "@/lib/supabase";

type UserAlert = {
  id: string;
  alerte: string;
  created_at: string;
};

export function subscribeToUserAlerts(
  userId: string,
  onAlert?: (alert: UserAlert) => void,
): RealtimeChannel {
  supabase.realtime.setAuth(getDataAccessToken() ?? "");

  const channel = supabase
    .channel(`user-alerts-${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "alertes",
        filter: `id=eq.${userId}`,
      },
      (payload) => {
        console.log("[Alerts] Payload complet reçu :", payload);

        const row = payload.new as Record<string, unknown>;
        const message = row.alerte ?? row.Alerte ?? row.message ?? row.body;
        const alert: UserAlert = {
          id: String(row.id ?? ""),
          alerte: typeof message === "string" ? message : "Alerte reçue sans contenu",
          created_at: String(row.created_at ?? new Date().toISOString()),
        };

        console.log("[Alerts] Nouvelle alerte reçue :", alert);
        onAlert?.(alert);
      },
    )
    .subscribe((status, error) => {
      if (error) {
        console.error("[Alerts] Erreur d'abonnement :", error);
        return;
      }

      console.log("[Alerts] Statut de l'abonnement :", status);
    });

  return channel;
}

export async function unsubscribeFromUserAlerts(channel: RealtimeChannel) {
  await supabase.removeChannel(channel);
}
