import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import TopBar from "./components/TopBar";
import DashboardTab from "./components/DashboardTab";
import ClientsTab from "./components/ClientsTab";
import LedgerTab from "./components/LedgerTab";
import TaxSummaryTab from "./components/TaxSummaryTab";
import ReceivablesTab from "./components/ReceivablesTab";
import ExportsTab from "./components/ExportsTab";
import ClientPortal from "./components/ClientPortal";
import { listBusinesses } from "./api";
import { clientPortalUrl, copyText } from "./clientLink";

const PAGE_META = {
  dashboard: {
    title: "Overview",
    subtitle: "Here is what is happening across your client portfolio today.",
  },
  clients: {
    title: "Clients",
    subtitle: "Manage and onboard your clients to your digital ledger system.",
  },
  ledger: {
    title: "Ledger",
    subtitle: "Review daily turnover and confidence for your selected client.",
  },
  receivables: {
    title: "Receivables",
    subtitle: "Compare what's been sold against what's actually been collected.",
  },
  tax: {
    title: "Tax Summary",
    subtitle: "Tax-ready summary aligned with Ministry of Revenue filing categories.",
  },
  exports: {
    title: "Exports",
    subtitle: "Build the VAT, withholding and ledger spreadsheets from scanned receipts.",
  },
};

function getClientIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const clientId = params.get("client");
  if (!clientId) return null;
  const n = Number(clientId);
  return Number.isFinite(n) ? n : null;
}

function AccountantView() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedBusinessId, setSelectedBusinessId] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [businesses, setBusinesses] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    listBusinesses().then((list) => {
      setBusinesses(list);
      if (!selectedBusinessId && list.length > 0) {
        setSelectedBusinessId(list[0].id);
      }
    });
  }, [refreshKey]);

  const meta = PAGE_META[activeTab];

  function previewClient() {
    if (!selectedBusinessId) return;
    window.open(clientPortalUrl(selectedBusinessId), "_blank");
  }

  async function copyShareLink() {
    const link = clientPortalUrl(selectedBusinessId);
    if (await copyText(link)) {
      alert("Client link copied — send this to your client via WhatsApp/Telegram/SMS.");
    } else {
      window.prompt("Copy this link and send it to your client:", link);
    }
  }

  const needsClient = activeTab !== "clients" && activeTab !== "dashboard";

  return (
    <div className="layout">
      <Sidebar activeTab={activeTab} onNavigate={setActiveTab} />

      <div className="main">
        <TopBar
          businesses={businesses}
          selectedBusinessId={selectedBusinessId}
          onSelectBusiness={setSelectedBusinessId}
          onPreviewClient={previewClient}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <div className="content">
          <div className="page-header">
            <div>
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>
            {selectedBusinessId && activeTab !== "clients" && (
              <button type="button" className="btn secondary small" onClick={copyShareLink}>
                Copy client link
              </button>
            )}
          </div>

          {activeTab === "dashboard" && (
            <DashboardTab
              businessId={selectedBusinessId}
              refreshKey={refreshKey}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "clients" && (
            <ClientsTab
              selectedId={selectedBusinessId}
              onSelect={setSelectedBusinessId}
              searchQuery={searchQuery}
            />
          )}

          {needsClient && !selectedBusinessId && (
            <div className="panel empty-panel">
              <p>Add a client under Clients to get started.</p>
            </div>
          )}

          {activeTab === "ledger" && selectedBusinessId && (
            <LedgerTab businessId={selectedBusinessId} refreshKey={refreshKey} />
          )}
          {activeTab === "receivables" && selectedBusinessId && (
            <ReceivablesTab businessId={selectedBusinessId} refreshKey={refreshKey} />
          )}
          {activeTab === "tax" && selectedBusinessId && (
            <TaxSummaryTab businessId={selectedBusinessId} refreshKey={refreshKey} />
          )}
          {activeTab === "exports" && selectedBusinessId && (
            <ExportsTab businessId={selectedBusinessId} refreshKey={refreshKey} />
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const clientId = getClientIdFromUrl();
  if (clientId) return <ClientPortal businessId={clientId} />;
  return <AccountantView />;
}
