const HEALTH_PATHS = ["/api/v1/health", "/api/health"];

/** Ping backend health with a strict timeout (boot check). */
export async function pingServerHealth(
  baseUrl: string,
  timeoutMs = 3000
): Promise<boolean> {
  const base = baseUrl.replace(/\/$/, "");

  for (const path of HEALTH_PATHS) {
    const url = `${base}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, {
        method: "GET",
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = await res.json().catch(() => null);
      if (data?.status === "ok") return true;
    } catch {
      // try next path
    } finally {
      clearTimeout(timer);
    }
  }

  return false;
}

export const HEALTH_PATH = HEALTH_PATHS[0];
