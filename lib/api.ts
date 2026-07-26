/**
 * API client for the Accounting Ecosystem backend.
 * Set EXPO_PUBLIC_API_URL in .env (use LAN IP for physical devices).
 */
import { getApiBaseUrl } from "@/lib/apiConfig";

let clientToken: string | null = null;
const REQUEST_TIMEOUT_MS = 12000;

export function setClientToken(token: string | null) {
  clientToken = token;
}

export function getClientToken() {
  return clientToken;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: "network" | "timeout" | "http" = "http"
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const apiBase = await getApiBaseUrl();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (clientToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${clientToken}`;
  }

  if (
    options.body &&
    !(options.body instanceof FormData) &&
    !headers["Content-Type"]
  ) {
    headers["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }));
      throw new ApiError(
        typeof err.detail === "string" ? err.detail : `Request failed (${res.status})`,
        "http"
      );
    }

    return res.json();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ApiError(
        `Server did not respond in time. Check that the backend is running at ${apiBase} and your phone is on the same Wi‑Fi network.`,
        "timeout"
      );
    }
    throw new ApiError(
      `Cannot reach server at ${apiBase}. Use your PC's Wi‑Fi IP (not 10.0.2.2) and start backend with: uvicorn main:app --host 0.0.0.0 --port 8000`,
      "network"
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function apiUrl(path: string): Promise<string> {
  if (path.startsWith("http")) return path;
  const apiBase = await getApiBaseUrl();
  return `${apiBase}${path}`;
}

import { pingServerHealth, HEALTH_PATH } from "@/lib/serverHealth";

export async function checkApiHealth(timeoutMs = 3000): Promise<boolean> {
  try {
    const apiBase = await getApiBaseUrl();
    return pingServerHealth(apiBase, timeoutMs);
  } catch {
    return false;
  }
}

export { HEALTH_PATH };

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export interface VerifyTokenResponse {
  valid: boolean;
  token: string;
  client: {
    id: number;
    name: string;
    businessName: string;
    email: string;
    phone: string;
    profilePictureUrl?: string;
    taxId: string;
    accountant: {
      id: string;
      name: string;
      email: string;
      phone: string;
      title: string;
    };
  };
}

export async function verifyInviteToken(token: string): Promise<VerifyTokenResponse> {
  return request(`/api/auth/client/verify-token?token=${encodeURIComponent(token)}`);
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function getProfile() {
  return request<VerifyTokenResponse["client"]>("/api/client/profile");
}

export async function updateProfile(data: {
  fullName?: string;
  businessName?: string;
  email?: string;
  phone?: string;
  profilePicture?: { uri: string; name: string; type: string };
}) {
  const form = new FormData();
  if (data.fullName) form.append("fullName", data.fullName);
  if (data.businessName) form.append("businessName", data.businessName);
  if (data.email) form.append("email", data.email);
  if (data.phone) form.append("phone", data.phone);
  if (data.profilePicture) {
    form.append("profilePicture", {
      uri: data.profilePicture.uri,
      name: data.profilePicture.name,
      type: data.profilePicture.type,
    } as unknown as Blob);
  }

  return request<VerifyTokenResponse["client"]>("/api/client/profile", {
    method: "PUT",
    body: form,
  });
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

export interface ApiExpense {
  id: number;
  clientId: number;
  type: "IMAGE" | "VOICE" | "TEXT";
  receiptImageUrl?: string;
  audioUrl?: string;
  transcriptText?: string;
  rawText?: string;
  amount: number;
  category: string;
  status: "PENDING" | "APPROVED" | "FLAGGED";
  createdAt: string;
}

export async function fetchExpenses(): Promise<ApiExpense[]> {
  return request("/api/client/expenses");
}

export async function uploadPhotoExpense(
  uri: string,
  amount: number,
  category: string,
  description: string
): Promise<ApiExpense> {
  const form = new FormData();
  const filename = uri.split("/").pop() || "receipt.jpg";
  form.append("file", {
    uri,
    name: filename,
    type: "image/jpeg",
  } as unknown as Blob);
  form.append("amount", String(amount));
  form.append("category", category);
  form.append("description", description);

  return request("/api/client/expenses/upload-photo", {
    method: "POST",
    body: form,
  });
}

export async function uploadVoiceExpense(
  uri: string,
  transcript?: string
): Promise<ApiExpense> {
  const form = new FormData();
  form.append("file", {
    uri,
    name: "voice.m4a",
    type: "audio/m4a",
  } as unknown as Blob);
  if (transcript) form.append("transcript", transcript);

  return request("/api/client/expenses/upload-voice", {
    method: "POST",
    body: form,
  });
}

export async function uploadTextExpense(text: string): Promise<ApiExpense> {
  return request("/api/client/expenses/upload-text", {
    method: "POST",
    body: JSON.stringify({ text }),
  });
}

export async function mapApiExpenseToLocal(e: ApiExpense) {
  const sourceMap = { IMAGE: "camera", VOICE: "voice", TEXT: "text" } as const;
  const statusMap = {
    PENDING: "pending",
    APPROVED: "approved",
    FLAGGED: "flagged",
  } as const;

  const imageUrl = e.receiptImageUrl ? await apiUrl(e.receiptImageUrl) : undefined;
  const audioUrlResolved = e.audioUrl ? await apiUrl(e.audioUrl) : undefined;

  return {
    id: String(e.id),
    amount: e.amount,
    date: e.createdAt.split("T")[0],
    description: e.rawText || e.transcriptText || "Expense",
    category: e.category as import("@/types").ExpenseCategory,
    source: sourceMap[e.type],
    status: statusMap[e.status],
    imageUri: imageUrl,
    audioUri: audioUrlResolved,
    transcript: e.transcriptText,
    createdAt: e.createdAt,
  };
}
