import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "connecteo-location-tracking-enabled";

type LocationTrackingContextValue = {
  enabled: boolean;
  ready: boolean;
  /** L'utilisateur a coupé le suivi pendant cette ouverture. */
  paused: boolean;
  setEnabled: (value: boolean) => Promise<void>;
};

const LocationTrackingContext = createContext<LocationTrackingContextValue | undefined>(undefined);

export function LocationTrackingProvider({ children }: React.PropsWithChildren) {
  const [enabled, setEnabledState] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
      if (cancelled) return;
      setEnabledState(value === "1");
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setEnabled = useCallback(async (value: boolean) => {
    setPaused(!value);
    setEnabledState(value);
    await AsyncStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  }, []);

  const value = useMemo(
    () => ({ enabled, ready, paused, setEnabled }),
    [enabled, paused, ready, setEnabled],
  );

  return <LocationTrackingContext.Provider value={value}>{children}</LocationTrackingContext.Provider>;
}

export function useLocationTracking() {
  const context = useContext(LocationTrackingContext);
  if (!context) {
    throw new Error("useLocationTracking doit être utilisé dans LocationTrackingProvider");
  }
  return context;
}
