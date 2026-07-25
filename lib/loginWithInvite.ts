import { parseInviteToken } from "@/lib/inviteUtils";
import { pingServerHealth } from "@/lib/serverHealth";
import {
  getApiBaseUrlCandidates,
  getSavedApiBaseUrl,
  setApiBaseUrl,
} from "@/lib/apiConfig";
import { ApiError } from "@/lib/api";
import { validateInviteToken } from "@/lib/clientApi";
import { ClientProfile } from "@/types";

export interface LoginWithInviteResult {
  jwt: string;
  inviteToken: string;
  client: ClientProfile;
}

/** Probe known backend addresses and remember the one that answers. */
export async function discoverServerUrl(): Promise<string | null> {
  const saved = await getSavedApiBaseUrl();
  const candidates = [
    ...(saved ? [saved] : []),
    ...getApiBaseUrlCandidates(),
  ];

  for (const url of candidates) {
    if (await pingServerHealth(url, 4000)) {
      await setApiBaseUrl(url);
      return url;
    }
  }
  return null;
}

/**
 * Verify an invite link against the backend and return the client session.
 * The backend address is resolved automatically.
 */
export async function loginWithInviteLink(
  linkOrToken: string
): Promise<LoginWithInviteResult> {
  const inviteToken = parseInviteToken(linkOrToken);
  if (!inviteToken) {
    throw new ApiError(
      "That doesn't look like a valid invite link. Paste the whole link your accountant sent, e.g. accountingapp://invite?token=...",
      "http"
    );
  }

  const serverUrl = await discoverServerUrl();
  if (!serverUrl) {
    const tried = getApiBaseUrlCandidates().join(", ");
    throw new ApiError(
      `Couldn't reach the accounting server. Make sure it's running (uvicorn main:app --host 0.0.0.0 --port 8000) and that this device is on the same Wi-Fi as the computer. Tried: ${tried}`,
      "network"
    );
  }

  const result = await validateInviteToken(inviteToken);

  return {
    jwt: result.token,
    inviteToken,
    client: result.client,
  };
}
