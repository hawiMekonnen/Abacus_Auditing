import { useState, useEffect } from "react";
import LogTab from "./LogTab";
import ClientHistory from "./ClientHistory";
import TelebirrDemo from "./TelebirrDemo";
import { listBusinesses } from "../api";

export default function ClientPortal({ businessId }) {
  const [businessName, setBusinessName] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    listBusinesses().then((list) => {
      const match = list.find((b) => b.id === businessId);
      if (match) setBusinessName(match.name);
      else setNotFound(true);
    });
  }, [businessId]);

  if (notFound) {
    return (
      <div className="client-portal">
        <header className="client-header">
          <div className="client-header-inner">
            <img src="/abacus-logo.png" alt="Abacus Audit" className="client-logo" />
          </div>
        </header>
        <main className="client-main">
          <div className="card empty-state">
            <p>This link isn't valid. Ask your accountant for a new link.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="client-portal">
      <header className="client-header">
        <div className="client-header-inner">
          <img src="/abacus-logo.png" alt="Abacus Audit" className="client-logo" />
          <div className="client-header-text">
            <span className="client-badge">Your shop</span>
            <h1>{businessName || "Loading…"}</h1>
          </div>
        </div>
      </header>

      <main className="client-main">
        <div className="client-intro">
          <h2>Log today's sales and payments</h2>
          <p>Snap a receipt, type what happened, or say it out loud. Your accountant handles the rest.</p>
        </div>

        {/* No key={refreshKey} here: remounting LogTab on every save wiped the
            "sent" confirmation before the shopkeeper could read it. LogTab
            resets itself, and the history below re-fetches instead. */}
        <LogTab
          businessId={businessId}
          clientMode
          onSaved={() => setRefreshKey((k) => k + 1)}
        />

        <ClientHistory businessId={businessId} refreshKey={refreshKey} />

        <TelebirrDemo
          businessId={businessId}
          onPaid={() => setRefreshKey((k) => k + 1)}
        />
      </main>
    </div>
  );
}
