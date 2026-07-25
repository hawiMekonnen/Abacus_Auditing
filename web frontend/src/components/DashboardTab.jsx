import { useEffect, useState } from "react";
import {
  getLedgerActivity,
  getLedgerSummary,
  getReceivables,
  listBusinesses,
} from "../api";

import ActivityFeed from "./ActivityFeed";
import { ChartCard, CollectionChart, TurnoverChart } from "./Charts";

export default function DashboardTab({ businessId, refreshKey, onNavigate }) {
  const [clientCount, setClientCount] = useState(0);
  const [ledger, setLedger] = useState(null);
  const [receivables, setReceivables] = useState(null);
  const [activity, setActivity] = useState([]);

  useEffect(() => {
    listBusinesses().then((list) => setClientCount(list.length));
  }, [refreshKey]);

  useEffect(() => {
    if (!businessId) return;
    getLedgerSummary(businessId).then(setLedger).catch(() => setLedger(null));
    getReceivables(businessId).then(setReceivables).catch(() => setReceivables(null));
    getLedgerActivity(businessId, 8).then(setActivity).catch(() => setActivity([]));
  }, [businessId, refreshKey]);

  if (!businessId) {
    return (
      <div className="panel empty-panel">
        <p>Select a client from the top bar or add one under Clients.</p>
      </div>
    );
  }

  const outstanding = receivables?.outstanding_receivable;
  // More collected than sold usually means sales went unlogged, or a payment
  // settled a sale from before this client came on board. Calling that a
  // negative receivable reads like a mistake, so it gets its own label.
  const collectedAhead = typeof outstanding === "number" && outstanding < 0;

  const sold = receivables?.total_sales ?? 0;
  const collectedPct = sold > 0
    ? Math.round((receivables.total_payments_received / sold) * 100)
    : null;

  const daysLogged = ledger?.days_logged ?? 0;

  return (
    <div className="dashboard">
      <div className="dash-stats">
        <div className="dash-stat-card">
          <div className="dash-stat-icon blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          </div>
          <div>
            <div className="dash-stat-num">{clientCount}</div>
            <div className="dash-stat-lbl">Total Active Clients</div>
          </div>
        </div>

        <div className="dash-stat-card">
          <div className="dash-stat-icon amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </svg>
          </div>
          <div>
            <div className="dash-stat-num">
              ETB {outstanding == null ? "—" : Math.abs(outstanding).toLocaleString()}
            </div>
            <div className="dash-stat-lbl">
              {collectedAhead ? "Collected ahead of logged sales" : "Outstanding Receivable"}
            </div>
          </div>
        </div>

        <div className="dash-stat-card">
          <div className="dash-stat-icon green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="6" width="20" height="12" rx="2" />
              <path d="M12 12h.01" />
            </svg>
          </div>
          <div>
            <div className="dash-stat-num">
              ETB {ledger?.grand_total?.toLocaleString() ?? "—"}
            </div>
            <div className="dash-stat-lbl">Total Volume Processed</div>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3 className="panel-title">Daily turnover</h3>
        <ChartCard>
          <TurnoverChart
            days={ledger?.daily_breakdown}
            average={ledger?.average_per_day}
          />
        </ChartCard>
      </div>

      <div className="panel">
        <h3 className="panel-title">Volume Distribution</h3>
        <div className="volume-cards">
          <div className="volume-item sold">
            <span className="volume-label">Total Sold</span>
            <span className="volume-value">
              ETB {receivables?.total_sales?.toLocaleString() ?? "0"}
            </span>
          </div>
          <div className="volume-item received">
            <span className="volume-label">Total Collected</span>
            <span className="volume-value">
              ETB {receivables?.total_payments_received?.toLocaleString() ?? "0"}
            </span>
          </div>
        </div>
        {/* The bar chart replaces a progress bar that couldn't show more than
            100%, and so hid exactly the case where collections run ahead. */}
        <ChartCard
          legend={[
            { label: "Sold (ETB)", tone: "sold" },
            { label: "Received (ETB)", tone: "received" },
          ]}
        >
          <CollectionChart days={receivables?.daily_breakdown} />
        </ChartCard>

        <p className="panel-note">
          {collectedPct !== null && `${collectedPct}% of sales collected · `}
          {daysLogged} day{daysLogged === 1 ? "" : "s"} logged ·{" "}
          {ledger?.confidence ?? "—"} confidence
        </p>
      </div>

      <div className="panel">
        <div className="panel-header-row">
          <h3 className="panel-title">Recent Activity</h3>
          <button type="button" className="link-btn" onClick={() => onNavigate("ledger")}>
            View full ledger ›
          </button>
        </div>

        <ActivityFeed
          items={activity}
          emptyText="Nothing logged yet. Send this client their portal link and ask them to photograph a receipt."
        />
      </div>
    </div>
  );
}
