// api.js
// ------
// Every call from the frontend to our FastAPI backend lives here.
// Keeping them in one file (instead of scattered inside components) means
// when you swap Whisperflow/Addis AI in on the backend, this file usually
// doesn't need to change at all — only main.py does.

const BASE_URL = "http://localhost:8000";

export async function createBusiness(name, taxCategory = "B") {
  const res = await fetch(`${BASE_URL}/businesses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, tax_category: taxCategory }),
  });
  if (!res.ok) throw new Error("Failed to create business");
  return res.json();
}

export async function listBusinesses() {
  const res = await fetch(`${BASE_URL}/businesses`);
  if (!res.ok) throw new Error("Failed to load businesses");
  return res.json();
}

export async function parseText(text) {
  const res = await fetch(`${BASE_URL}/parse`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) throw new Error("Failed to parse text");
  return res.json(); // { items: [...], entry_type: "sale" | "payment_received" }
}

// entryType is left null by the client portal: the backend reads the wording
// of rawText to decide between a sale and a payment received.
export async function saveEntries(businessId, rawText, items, entryType = null, receiptPath = null) {
  const res = await fetch(`${BASE_URL}/entries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      business_id: businessId,
      raw_text: rawText,
      items,
      entry_type: entryType,
      receipt_path: receiptPath,
    }),
  });
  if (!res.ok) throw new Error("Failed to save entries");
  return res.json();
}

export async function getLedgerSummary(businessId) {
  const res = await fetch(`${BASE_URL}/ledger/summary?business_id=${businessId}`);
  if (!res.ok) throw new Error("Failed to load summary");
  return res.json();
}

export async function getLedgerActivity(businessId, limit = 12) {
  const res = await fetch(
    `${BASE_URL}/ledger/activity?business_id=${businessId}&limit=${limit}`
  );
  if (!res.ok) throw new Error("Failed to load activity");
  return res.json();
}

export async function getWorkbook(businessId, dateFrom, dateTo) {
  const params = new URLSearchParams({ business_id: businessId });
  if (dateFrom) params.set("date_from", dateFrom);
  if (dateTo) params.set("date_to", dateTo);
  const res = await fetch(`${BASE_URL}/ledger/workbook?${params}`);
  if (!res.ok) throw new Error("Failed to load workbook");
  return res.json();
}

export async function getTaxSummary(businessId) {
  const res = await fetch(`${BASE_URL}/ledger/tax-summary?business_id=${businessId}`);
  if (!res.ok) throw new Error("Failed to load tax summary");
  return res.json();
}

export async function uploadReceipt(file, businessId) {
  const formData = new FormData();
  formData.append("file", file);
  if (businessId) formData.append("business_id", businessId);
  const res = await fetch(`${BASE_URL}/upload-receipt`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) throw new Error("Failed to upload receipt");
  return res.json(); // { receipt_path, ocr_text, ocr_error, receipt_id, fields, warnings }
}

export async function confirmReceipt(receiptId, receipt) {
  const res = await fetch(`${BASE_URL}/receipts/${receiptId}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(receipt),
  });
  if (!res.ok) throw new Error("Failed to save receipt");
  return res.json();
}

// The accountant has checked this one against the paper. Separate from
// confirming, which is what the client's send button does.
export async function reviewReceipt(receiptId) {
  const res = await fetch(`${BASE_URL}/receipts/${receiptId}/review`, {
    method: "POST",
  });
  if (!res.ok) throw new Error("Failed to mark the receipt checked");
  return res.json();
}

export async function listReceipts(businessId, dateFrom, dateTo) {
  const params = new URLSearchParams({ business_id: businessId });
  if (dateFrom) params.set("date_from", dateFrom);
  if (dateTo) params.set("date_to", dateTo);
  const res = await fetch(`${BASE_URL}/receipts?${params}`);
  if (!res.ok) throw new Error("Failed to load receipts");
  return res.json();
}

// The backend picks the filename and exposes it via Content-Disposition, so
// the same name shows up whether the file is downloaded from the browser or
// pulled straight off the API.
async function downloadFile(url, fallbackName) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("Download failed");

  const disposition = res.headers.get("Content-Disposition") || "";
  const match = disposition.match(/filename="?([^"]+)"?/);
  const blob = await res.blob();

  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = match ? match[1] : fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadReceiptExcel(receiptId) {
  return downloadFile(`${BASE_URL}/receipts/${receiptId}/excel`, "receipt.xlsx");
}

export async function getExportPeriods(businessId) {
  const res = await fetch(`${BASE_URL}/exports/periods?business_id=${businessId}`);
  if (!res.ok) throw new Error("Failed to load export periods");
  return res.json();
}

export async function downloadWorkbook(businessId, dateFrom, dateTo) {
  const params = new URLSearchParams({ business_id: businessId });
  if (dateFrom) params.set("date_from", dateFrom);
  if (dateTo) params.set("date_to", dateTo);
  return downloadFile(`${BASE_URL}/exports/workbook?${params}`, "filing-pack.xlsx");
}

export async function getReceivables(businessId) {
  const res = await fetch(`${BASE_URL}/ledger/receivables?business_id=${businessId}`);
  if (!res.ok) throw new Error("Failed to load receivables");
  return res.json();
}

// --- Telebirr Webhook Simulation (Hackathon Demo) ---
export async function simulateTelebirrPayment(businessId) {
  const fakeAmount = Math.floor(Math.random() * 4000) + 1000;
  const fakeRef = "TB" + Math.floor(Math.random() * 1000000000);
  const names = ["Abebe Kebede", "Almaz Tadesse", "Chala Demissie", "Hanna Belay", "Dawit Assefa"];
  const randomName = names[Math.floor(Math.random() * names.length)];

  const payload = {
    business_id: businessId,
    transaction_amount: fakeAmount,
    transaction_id: fakeRef,
    sender_name: randomName,
    status: "SUCCESS",
  };

  const res = await fetch(`${BASE_URL}/api/telebirr/webhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) throw new Error("Telebirr webhook failed");

  // The endpoint answers in Telebirr's own shape, which reports a rejected
  // payment as code "1" on a 200, so the status has to be read from the body.
  const body = await res.json();
  if (body.code !== "0") throw new Error(body.msg || "Telebirr rejected the payment");

  return { ...body, amount: fakeAmount, sender: randomName, reference: fakeRef };
}
