import { useEffect, useState } from "react";
import { getLedgerActivity } from "../api";

const BASE_URL = "http://localhost:8000";

const SOURCE_ICON = {
  "Receipt photo": "📷",
  Telebirr: "📲",
  "Typed or spoken": "✍️",
};

const FLOW_LABEL = {
  sale: "Sale",
  purchase: "Purchase",
  payment_received: "Payment in",
};

function money(value) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// "Sent 5 minutes ago" reads better than a timestamp on a phone, and the
// shopkeeper mostly wants to know whether today's entry went through.
function whenSent(isoString) {
  if (!isoString) return "";
  const sent = new Date(isoString.endsWith("Z") ? isoString : `${isoString}Z`);
  const minutes = Math.round((Date.now() - sent.getTime()) / 60000);

  if (Number.isNaN(minutes)) return "";
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) {
    const hours = Math.round(minutes / 60);
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  const days = Math.round(minutes / 1440);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return sent.toLocaleDateString();
}

// Everything the shopkeeper has sent their accountant, whichever way they
// sent it. This is the same feed the accountant sees on their dashboard, so
// the two sides can never disagree about what arrived.
export default function ClientHistory({ businessId, refreshKey }) {
  const [items, setItems] = useState(null);

  useEffect(() => {
    getLedgerActivity(businessId, 25)
      .then(setItems)
      .catch(() => setItems([]));
  }, [businessId, refreshKey]);

  if (!items) return null;

  return (
    <section className="receipt-history">
      <div className="history-head">
        <h2>What you've sent</h2>
        {items.length > 0 && (
          <span className="history-count">{items.length} recent</span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="card empty-state">
          <p>Nothing sent yet. Photograph a receipt, type it or say it above.</p>
        </div>
      ) : (
        <ul className="history-list">
          {items.map((item) => (
            <li key={item.id} className="history-item">
              {item.receipt_path ? (
                <a
                  href={`${BASE_URL}${item.receipt_path}`}
                  target="_blank"
                  rel="noreferrer"
                  className="history-thumb"
                >
                  <img src={`${BASE_URL}${item.receipt_path}`} alt="Receipt" />
                </a>
              ) : (
                <div className="history-thumb placeholder">
                  {SOURCE_ICON[item.source] || "📄"}
                </div>
              )}

              <div className="history-body">
                <strong>{item.title}</strong>
                <span className="history-meta">{item.detail}</span>
                <span className="history-meta">
                  {FLOW_LABEL[item.flow] || item.flow} · {whenSent(item.at)}
                </span>
                {item.confidence === "low" && (
                  <span className="history-check">
                    Hard to read — your accountant will check it
                  </span>
                )}
              </div>

              <div className="history-amount">
                <span className="history-total">ETB {money(item.amount)}</span>
                <span className={`history-status ${item.status}`}>
                  {item.status === "confirmed" ? "Sent ✓" : "Not sent"}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
