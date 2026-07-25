import type { ReactNode } from "react";
import { createContext, useContext, useCallback } from "react";
import {
  clearApiBaseUrlOverride,
  invalidateApiBaseUrlCache,
} from "@/lib/apiConfig";

interface ServerBootContextValue {
  resetServerConfig: () => Promise<void>;
}

const ServerBootContext = createContext<ServerBootContextValue | null>(null);

export function useServerBoot() {
  const ctx = useContext(ServerBootContext);
  if (!ctx) {
    throw new Error("useServerBoot must be used within ServerBootGate");
  }
  return ctx;
}

/** Lightweight provider — no boot blocking; invite screen handles login. */
export function ServerBootGate({ children }: { children: ReactNode }) {
  const resetServerConfig = useCallback(async () => {
    await clearApiBaseUrlOverride();
    invalidateApiBaseUrlCache();
  }, []);

  return (
    <ServerBootContext.Provider value={{ resetServerConfig }}>
      {children}
    </ServerBootContext.Provider>
  );
}
