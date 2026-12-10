import { isJwtKeyError, JWT_MISMATCH_MESSAGE } from '@/lib/jwtErrors';
import { supabase } from '@/lib/supabase';
import { Tables } from '@/lib/supabase';

export type SosAlert = Tables['sos_alerts']['Row'];
export type SosAlertInsert = Tables['sos_alerts']['Insert'];
export type SosAlertUpdate = Tables['sos_alerts']['Update'];

export type CreateSosAlertParams = {
  alertType?: 'sos' | 'medical' | 'fire' | 'police' | 'custom';
  message?: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  address?: string;
  networkType?: '4g' | '5g' | 'wifi' | 'lora' | 'none';
  batteryLevel?: number;
  metadata?: Record<string, any>;
};

export class SosError extends Error {
  constructor(
    message: string,
    public code: string,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'SosError';
  }
}

export class SosNetworkError extends SosError {
  constructor(message: string, originalError?: Error) {
    super(message, 'NETWORK_ERROR', originalError);
    this.name = 'SosNetworkError';
  }
}

export class SosNotAuthenticatedError extends SosError {
  constructor(message = 'Utilisateur non authentifié', originalError?: Error) {
    super(message, 'NOT_AUTHENTICATED', originalError);
    this.name = 'SosNotAuthenticatedError';
  }
}

function handleSosError(error: any, defaultMessage: string): never {
  if (isJwtKeyError(error)) {
    throw new SosNotAuthenticatedError(JWT_MISMATCH_MESSAGE, error);
  }
  if (error?.message?.includes('JWT') || error?.message?.includes('auth')) {
    throw new SosNotAuthenticatedError(defaultMessage, error);
  }
  if (error?.message?.includes('network') || error?.message?.includes('fetch')) {
    throw new SosNetworkError(defaultMessage, error);
  }
  throw new SosError(
    error?.message || defaultMessage,
    error?.code || 'UNKNOWN_ERROR',
    error
  );
}

class SosService {
  async createAlert(params: CreateSosAlertParams): Promise<SosAlert> {
    const { data, error } = await supabase.rpc('create_sos_alert', {
      p_alert_type: params.alertType || 'sos',
      p_message: params.message || null,
      p_latitude: params.latitude || null,
      p_longitude: params.longitude || null,
      p_accuracy: params.accuracy || null,
      p_address: params.address || null,
      p_network_type: params.networkType || null,
      p_battery_level: params.batteryLevel || null,
      p_metadata: params.metadata || {},
    });

    if (error) handleSosError(error, "Impossible de créer l'alerte SOS");
    return data;
  }

  async cancelAlert(alertId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc('cancel_sos_alert', {
      p_alert_id: alertId,
    });
    if (error) handleSosError(error, "Impossible d'annuler l'alerte");
    return data;
  }

  async acknowledgeAlert(alertId: string): Promise<SosAlert> {
    const { data, error } = await supabase.rpc('acknowledge_sos_alert', {
      p_alert_id: alertId,
    });
    if (error) handleSosError(error, "Impossible de prendre en charge l'alerte");
    return data;
  }

  async resolveAlert(alertId: string): Promise<SosAlert> {
    const { data, error } = await supabase.rpc('resolve_sos_alert', {
      p_alert_id: alertId,
    });
    if (error) handleSosError(error, "Impossible de résoudre l'alerte");
    return data;
  }

  async getMyAlerts(limit = 50, before?: string): Promise<SosAlert[]> {
    const { data, error } = await supabase.rpc('get_my_sos_alerts', {
      p_limit: limit,
      p_before: before || null,
    });
    if (error) handleSosError(error, 'Impossible de charger les alertes');
    return data || [];
  }

  async getActiveAlerts(limit = 50): Promise<SosAlert[]> {
    const { data, error } = await supabase.rpc('get_active_sos_alerts', {
      p_limit: limit,
    });
    if (error) handleSosError(error, 'Impossible de charger les alertes actives');
    return data || [];
  }

  subscribeToMyAlerts(
    onInsert: (alert: SosAlert) => void,
    onUpdate: (alert: SosAlert) => void,
    onError?: (error: SosError) => void
  ): () => void {
    const channel = supabase
      .channel('sos_alerts')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'sos_alerts',
        },
        (payload) => onInsert(payload.new as SosAlert)
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'sos_alerts',
        },
        (payload) => onUpdate(payload.new as SosAlert)
      )
      .subscribe((status, err) => {
        if (status === 'CHANNEL_ERROR' && err && onError) {
          onError(new SosNetworkError('Erreur connexion temps réel', err));
        }
      });

    return () => supabase.removeChannel(channel);
  }
}

export const sosService = new SosService();