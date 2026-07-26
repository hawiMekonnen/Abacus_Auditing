import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";

const STORAGE_KEY = "api_base_url_resolved";
const API_PORT = 8000;

let cachedOverride: string | null | undefined;

function normalize(url: string) {
  return url.trim().replace(/\/+$/, "");
}

/**
 * Host of the machine running Metro. On a physical device in Expo Go this is
 * the PC's LAN IP, which is also where the backend runs.
 */
function metroHost(): string | null {
  const raw =
    Constants.expoConfig?.hostUri ??
    (Constants as any).expoGoConfig?.debuggerHost ??
    (Constants as any).manifest2?.extra?.expoGo?.debuggerHost ??
    (Constants as any).manifest?.debuggerHost ??
    null;

  if (typeof raw !== "string" || !raw) return null;

  const host = raw
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")
    .split("/")[0]
    .split(":")[0];

  // Tunnel hosts (*.exp.direct) don't proxy port 8000, so they're unusable.
  if (!host || host.endsWith(".exp.direct")) return null;
  return host;
}

/** Every address worth trying, most likely first. */
export function getApiBaseUrlCandidates(): string[] {
  const list: string[] = [];
  const push = (url?: string | null) => {
    if (!url) return;
    const clean = normalize(url);
    if (clean && !list.includes(clean)) list.push(clean);
  };

  const host = metroHost();
  if (host) push(`http://${host}:${API_PORT}`);

  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) push(envUrl);

  if (Platform.OS === "web" && typeof window !== "undefined") {
    push(`http://${window.location.hostname}:${API_PORT}`);
  }

  if (Platform.OS === "android") push(`http://10.0.2.2:${API_PORT}`);
  push(`http://127.0.0.1:${API_PORT}`);
  push(`http://localhost:${API_PORT}`);

  return list;
}

export function getDefaultApiUrl() {
  return getApiBaseUrlCandidates()[0];
}

/** The address that last worked, if any. */
export async function getSavedApiBaseUrl(): Promise<string | null> {
  if (cachedOverride === undefined) {
    cachedOverride = await AsyncStorage.getItem(STORAGE_KEY);
  }
  return cachedOverride;
}

export async function hasSavedApiBaseUrl(): Promise<boolean> {
  const saved = await getSavedApiBaseUrl();
  return !!saved?.trim();
}

export async function getApiBaseUrl(): Promise<string> {
  const saved = await getSavedApiBaseUrl();
  return saved || getDefaultApiUrl();
}

export async function setApiBaseUrl(url: string) {
  const clean = normalize(url);
  cachedOverride = clean;
  await AsyncStorage.setItem(STORAGE_KEY, clean);
}

export async function clearApiBaseUrlOverride() {
  cachedOverride = null;
  await AsyncStorage.removeItem(STORAGE_KEY);
}

export function invalidateApiBaseUrlCache() {
  cachedOverride = undefined;
}

export function isEmulatorUrl(url: string) {
  return (
    url.includes("10.0.2.2") ||
    url.includes("localhost") ||
    url.includes("127.0.0.1")
  );
}
