import { money, whenLogged } from "../activityFormat";

const BASE_URL = "http://localhost:8000";

const SOURCE_ICON = {
  "Receipt photo": "📷",
  Telebirr: "📲",
  "Typed or spoken": "🎤",
};

export default function ActivityFeed({ items, emptyText }) {
  if (!items || items.length === 0) {
    return <p className="panel-note">{emptyText}</p>;
  }

  return (
    <ul className="activity-feed">
      {items.map((item) => (
        <li key={item.id} className="activity-item">
          {item.receipt_path ? (
            <a
              href={`${BASE_URL}${item.receipt_path}`}
              target="_blank"
              rel="noreferrer"
              className="activity-thumb"
              title="Open the photo the client sent"
            >
              <img src={`${BASE_URL}${item.receipt_path}`} alt="Receipt" />
            </a>
          ) : (
            <div className="activity-thumb placeholder">
              {SOURCE_ICON[item.source] || "📝"}
            </div>
          )}

          <div className="activity-body">
            <strong>{item.title}</strong>
            <span className="activity-detail">{item.detail}</span>
            {item.confidence === "low" && (
              <span
                className="activity-confidence"
                title={item.confidence_reason || "Check this one against the paper"}
              >
                Low confidence
              </span>
            )}
          </div>

          <div className="activity-side">
            <span className="activity-amount">ETB {money(item.amount)}</span>
            <span className="activity-meta">
              <span className="badge blue">{item.source}</span>
              {whenLogged(item.at)}
            </span>
          </div>

          {item.warnings > 0 && (
            <span className="activity-flag" title="Needs review">
              {item.warnings} ⚠
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
