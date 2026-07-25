import { asLocalDate, money, whenLogged } from "../activityFormat";
import { downloadReceiptExcel } from "../api";

const BASE_URL = "http://localhost:8000";

const SOURCE = {
  "Receipt photo": { label: "Photo", cls: "photo" },
  Telebirr: { label: "Telebirr", cls: "telebirr" },
  "Typed or spoken": { label: "Typed", cls: "typed" },
};

const FLOW = {
  sale: { label: "Sale", cls: "sale" },
  purchase: { label: "Purchase", cls: "purchase" },
  payment_received: { label: "Payment in", cls: "payment" },
};

function splitTimestamp(isoString) {
  const at = asLocalDate(isoString);
  if (!at) return { date: "—", time: "" };
  return {
    date: at.toLocaleDateString("en-CA"),
    time: at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  };
}

export default function ActivityTable({ items, emptyText }) {
  // Deliberately no single grand total: sales, purchases and incoming
  // payments are different directions of money and adding them together
  // would produce a figure an accountant can't use.
  const totals = items.reduce((acc, item) => {
    acc[item.flow] = (acc[item.flow] || 0) + (item.amount || 0);
    return acc;
  }, {});

  return (
    <div className="table-scroll">
      <table className="mono receipts-table activity-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Time</th>
            <th>Logged</th>
            <th>Source</th>
            <th>Description</th>
            <th>Detail</th>
            <th>Type</th>
            <th className="num">Amount (ETB)</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.length === 0 && (
            <tr>
              <td colSpan={10} className="empty">
                {emptyText}
              </td>
            </tr>
          )}
          {items.map((item) => {
            const { date, time } = splitTimestamp(item.at);
            const source = SOURCE[item.source] || { label: item.source, cls: "typed" };
            const flow = FLOW[item.flow] || { label: item.flow, cls: "" };
            return (
              <tr key={item.id} className={item.warnings > 0 ? "row-flagged" : ""}>
                <td>{date}</td>
                <td>{time}</td>
                <td className="muted">{whenLogged(item.at)}</td>
                <td>
                  <span className={`pill ${source.cls}`}>{source.label}</span>
                </td>
                <td>
                  {item.title}
                  {item.warnings > 0 && (
                    <span className="flag-inline" title="Needs review">
                      {item.warnings} ⚠
                    </span>
                  )}
                </td>
                <td className="detail-cell" title={item.detail}>
                  {item.detail || <span className="muted">—</span>}
                </td>
                <td>
                  <span className={`pill ${flow.cls}`}>{flow.label}</span>
                </td>
                <td className="num">{money(item.amount)}</td>
                <td>
                  <span className={`pill ${item.status}`}>
                    {item.status === "confirmed" ? "Posted" : "Draft"}
                  </span>
                </td>
                <td className="row-actions">
                  {item.receipt_path && (
                    <a
                      href={`${BASE_URL}${item.receipt_path}`}
                      target="_blank"
                      rel="noreferrer"
                      className="link-btn"
                    >
                      Photo
                    </a>
                  )}
                  {item.receipt_id && (
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => downloadReceiptExcel(item.receipt_id)}
                    >
                      Excel
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        {items.length > 0 && (
          <tfoot>
            <tr>
              <td colSpan={7}>
                {items.length} event(s) ·{" "}
                {Object.entries(FLOW)
                  .filter(([key]) => totals[key])
                  .map(([key, { label }]) => `${label} ${money(totals[key])}`)
                  .join(" · ")}
              </td>
              <td colSpan={3} />
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
