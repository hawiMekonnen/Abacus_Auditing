import {
  fetchExpenses,
  getProfile,
  mapApiExpenseToLocal,
  setClientToken,
  updateProfile,
  uploadPhotoExpense,
  uploadTextExpense,
  uploadVoiceExpense,
  verifyInviteToken,
  apiUrl,
  type VerifyTokenResponse,
} from "@/lib/api";
import { ClientProfile } from "@/types";
import { parseInviteToken } from "@/lib/inviteUtils";

export async function mapApiProfileToClient(
  profile: VerifyTokenResponse["client"]
): Promise<ClientProfile> {
  return {
    id: String(profile.id),
    name: profile.name,
    businessName: profile.businessName,
    email: profile.email,
    phone: profile.phone,
    taxId: profile.taxId,
    profilePictureUrl: profile.profilePictureUrl
      ? await apiUrl(profile.profilePictureUrl)
      : undefined,
    accountant: profile.accountant,
  };
}

export async function validateInviteToken(rawToken: string) {
  const token = parseInviteToken(rawToken) || rawToken.trim();
  const result = await verifyInviteToken(token);
  setClientToken(result.token);

  return {
    valid: true,
    token: result.token,
    inviteToken: token,
    client: await mapApiProfileToClient(result.client),
  };
}

export async function loadProfileFromApi() {
  const profile = await getProfile();
  return mapApiProfileToClient(profile);
}

export async function saveClientProfile(data: {
  fullName?: string;
  businessName?: string;
  email?: string;
  phone?: string;
}) {
  const profile = await updateProfile(data);
  return mapApiProfileToClient(profile);
}

export async function loadExpensesFromApi() {
  const items = await fetchExpenses();
  return Promise.all(items.map(mapApiExpenseToLocal));
}

export async function submitPhotoExpense(
  uri: string,
  amount: number,
  category: string,
  description: string
) {
  const expense = await uploadPhotoExpense(uri, amount, category, description);
  return mapApiExpenseToLocal(expense);
}

export async function submitVoiceExpense(uri: string, transcript?: string) {
  const expense = await uploadVoiceExpense(uri, transcript);
  return mapApiExpenseToLocal(expense);
}

export async function submitTextExpense(text: string) {
  const expense = await uploadTextExpense(text);
  return mapApiExpenseToLocal(expense);
}

export async function uploadClientProfilePicture(uri: string) {
  const filename = uri.split("/").pop() || "avatar.jpg";
  const profile = await updateProfile({
    profilePicture: { uri, name: filename, type: "image/jpeg" },
  });
  return mapApiProfileToClient(profile);
}

export { parseNaturalLanguage, VOICE_TRANSCRIPT_SAMPLES } from "./mockApi";
