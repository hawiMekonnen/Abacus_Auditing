import { ClientProfile, Expense, InviteValidation, Message } from "@/types";

const MOCK_ACCOUNTANT = {
  id: "acc-1",
  name: "Alex Reed",
  email: "alex.reed@cpafirm.com",
  phone: "+1 (555) 234-8901",
  title: "CPA",
};

const MOCK_CLIENT: ClientProfile = {
  id: "client-1",
  name: "Jordan Mitchell",
  businessName: "Mitchell Design Studio",
  email: "jordan@mitchelldesign.com",
  phone: "+1 (555) 987-6543",
  taxId: "XX-XXXXXXX",
  accountant: MOCK_ACCOUNTANT,
};

export const MOCK_EXPENSES: Expense[] = [
  {
    id: "exp-1",
    amount: 54.0,
    date: "2026-07-22",
    description: "Office supplies",
    category: "Supplies",
    merchant: "Staples",
    source: "camera",
    status: "pending",
    imageUri: "https://picsum.photos/seed/receipt1/400/600",
    createdAt: "2026-07-22T14:30:00Z",
  },
  {
    id: "exp-2",
    amount: 128.5,
    date: "2026-07-18",
    description: "Client lunch meeting",
    category: "Meals",
    merchant: "The Garden Bistro",
    source: "voice",
    status: "approved",
    transcript: "Spent $128.50 on client lunch at The Garden Bistro",
    createdAt: "2026-07-18T12:15:00Z",
  },
  {
    id: "exp-3",
    amount: 67.25,
    date: "2026-07-12",
    description: "Fuel for site visit",
    category: "Fuel",
    merchant: "Shell Gas",
    source: "text",
    status: "flagged",
    accountantNotes:
      "Please attach a clearer photo of this receipt from 07/12",
    createdAt: "2026-07-12T09:45:00Z",
  },
  {
    id: "exp-4",
    amount: 245.0,
    date: "2026-07-08",
    description: "Monthly internet service",
    category: "Utilities",
    merchant: "Comcast Business",
    source: "camera",
    status: "approved",
    imageUri: "https://picsum.photos/seed/receipt2/400/600",
    createdAt: "2026-07-08T16:00:00Z",
  },
  {
    id: "exp-5",
    amount: 32.99,
    date: "2026-07-05",
    description: "Software subscription",
    category: "Other",
    merchant: "Adobe",
    source: "text",
    status: "pending",
    createdAt: "2026-07-05T11:20:00Z",
  },
];

export const MOCK_MESSAGES: Message[] = [
  {
    id: "msg-1",
    type: "comment",
    content:
      "Please attach a clearer photo of this receipt from 07/12",
    sender: "Alex Reed",
    expenseId: "exp-3",
    createdAt: "2026-07-13T10:00:00Z",
    read: false,
  },
  {
    id: "msg-2",
    type: "system",
    content: "Monthly Tax Statements ready for download",
    createdAt: "2026-07-20T08:00:00Z",
    read: true,
  },
  {
    id: "msg-3",
    type: "client",
    content: "I'll upload a new photo today. Thanks!",
    sender: "Jordan Mitchell",
    expenseId: "exp-3",
    createdAt: "2026-07-13T14:30:00Z",
    read: true,
  },
  {
    id: "msg-4",
    type: "comment",
    content: "Your Q2 expense report has been approved. Great work!",
    sender: "Alex Reed",
    createdAt: "2026-07-01T09:00:00Z",
    read: true,
  },
];

const VALID_TOKENS: Record<string, ClientProfile> = {
  xyz123: MOCK_CLIENT,
  demo456: {
    ...MOCK_CLIENT,
    id: "client-2",
    name: "Sam Rivera",
    businessName: "Rivera Consulting LLC",
  },
};

export async function validateInviteToken(
  token: string
): Promise<InviteValidation> {
  await delay(1500);

  const client = VALID_TOKENS[token];
  if (!client) {
    return { valid: false, token, client: MOCK_CLIENT };
  }

  return { valid: true, token, client };
}

export function parseNaturalLanguage(text: string): {
  amount: number;
  description: string;
  category: Expense["category"];
  merchant?: string;
} {
  const amountMatch = text.match(/\$?(\d+(?:\.\d{2})?)/);
  const amount = amountMatch ? parseFloat(amountMatch[1]) : 0;

  let category: Expense["category"] = "Other";
  const lower = text.toLowerCase();
  if (lower.includes("fuel") || lower.includes("gas")) category = "Fuel";
  else if (lower.includes("lunch") || lower.includes("meal") || lower.includes("dinner"))
    category = "Meals";
  else if (lower.includes("supplies") || lower.includes("office"))
    category = "Supplies";
  else if (lower.includes("utility") || lower.includes("internet") || lower.includes("electric"))
    category = "Utilities";

  const atMatch = text.match(/at\s+([A-Za-z0-9\s']+)/i);
  const merchant = atMatch ? atMatch[1].trim() : undefined;

  return {
    amount,
    description: text.slice(0, 80) || "Expense entry",
    category,
    merchant,
  };
}

export const VOICE_TRANSCRIPT_SAMPLES = [
  "Spent $54.00 on office supplies at Staples today",
  "Paid $32.50 for parking downtown",
  "Client dinner at Olive Garden, $89.75",
  "Gas fill-up at Shell, forty-five dollars",
];

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
