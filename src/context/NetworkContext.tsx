import * as Network from "expo-network";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

import { resolveConnectionMode, type NetworkMode } from "../services/lora/LoraService";

type NetworkContextValue = {
  isConnected: boolean;
  isLoraMode: boolean;
  mode: NetworkMode;
  pendingMessages: number;
  failedMessages: number;
  queueLoraMessage: (content: string) => number;
};

const NetworkContext = createContext<NetworkContextValue | undefined>(undefined);

export function NetworkProvider({ children }: React.PropsWithChildren) {
  const networkState = Network.useNetworkState();
  const isConnected = networkState.isInternetReachable ?? networkState.isConnected ?? false;
  const [pendingMessages, setPendingMessages] = useState(0);
  const [failedMessages] = useState(0);
  const mode = resolveConnectionMode({ isConnected, isLoraAvailable: true });
  const isLoraMode = mode === "lora";

  useEffect(() => {
    const subscription = Network.addNetworkStateListener((state) => {
      if (state.isInternetReachable ?? state.isConnected) {
        setPendingMessages(0);
      }
    });
    return () => subscription.remove();
  }, []);

  const value = useMemo(
    () => ({
      isConnected,
      isLoraMode,
      mode,
      pendingMessages,
      failedMessages,
      queueLoraMessage: (content: string) => {
        if (!content.trim()) return pendingMessages;
        setPendingMessages((current) => current + 1);
        return pendingMessages + 1;
      },
    }),
    [failedMessages, isConnected, isLoraMode, mode, pendingMessages],
  );

  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

export function useNetwork() {
  const context = useContext(NetworkContext);
  if (!context) {
    throw new Error("useNetwork doit être utilisé dans NetworkProvider");
  }
  return context;
}
