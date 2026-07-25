import { useEffect, useState } from "react";
import { downloadWorkbook, getExportPeriods, listReceipts } from "../api";

const CALENDARS = [
  { id: "gregorian_months", label: "Gregorian month" },
  { id: "ethiopian_months", label: "Ethiopian month" },
  { id: "fiscal_years", label: "Fiscal year" },
  { id: "all", label: "Everything" },
];

const SHEETS = [
  ["Cover", "Client, period in both calendars, and the headline VAT and withholding figures."],
  ["VAT Register", "Every receipt with its taxable base and VAT, netted to what you owe the Ministry."],
  ["WHT Register", "Purchases over the withholding threshold, flagged where no supplier TIN was captured."],
  ["Purchase Journal", "Supplier spending line by line, cross-referenced to each receipt."],
  ["Sales Journal", "Sales line by line, on the same basis."],
  ["General Ledger", "Double-entry postings per account with a running balance."],
];

function money(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function ExportsTab({ businessId, refreshKey }) {
  const [periods, setPeriods] = useState(null);
  const [calendar, setCalendar] = useState("gregorian_months");
  const [selected, setSelected] = useState("");
  const [receipts, setReceipts] = useState([]);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getExportPeriods(businessId)
      .then((data) => {
        setPeriods(data);
        const first = data.gregorian_months[0];
        setCalendar("gregorian_months");
        setSelected(first ? `${first.date_from}|${first.date_to}` : "");
      })
      .catch(() => setError("Could not load export periods."));
  }, [businessId, refreshKey]);

  const [dateFrom, dateTo] = selected ? selected.split("|") : [null, null];

  useEffect(() => {
    listReceipts(businessId, dateFrom, dateTo)
      .then(setReceipts)
      .catch(() => setReceipts([]));
  }, [businessId, dateFrom, dateTo, refreshKey]);

  function chooseCalendar(id) {
    setCalendar(id);
    if (id === "all") {
      setSelected("");
      return;
    }
    const first = periods?.[id]?.[0];
    setSelected(first ? `${first.date_from}|${first.date_to}` : "");
  }

  async function handleDownload() {
    setDownloading(true);
    setError("");
    try {
      await downloadWorkbook(businessId, dateFrom, dateTo);
    } catch (e) {
      setError("Could not build the workbook — is the backend running?");
    } finally {
      setDownloading(false);
    }
  }

  const options = calendar === "all" ? [] : periods?.[calendar] || [];

  const outputVat = receipts
    .filter((r) => r.direction === "sale")
    .reduce((sum, r) => sum + (r.vat_amount || 0), 0);
  const inputVat = receipts
    .filter((r) => r.direction !== "sale")
    .reduce((sum, r) => sum + (r.vat_amount || 0), 0);
  const netVat = outputVat - inputVat;
  const drafts = receipts.filter((r) => r.status !== "confirmed").length;
  const flagged = receipts.filter((r) => (r.warnings || []).length > 0).length;

  return (
    <div className="export-grid">
      <div className="card">
        <h2>Build a filing pack</h2>
        <p className="sub">
          One spreadsheet with the registers and journals your client's receipts add up to.
        </p>

        <div className="row">
          <label className="field-label">Period type</label>
          <div className="type-toggle">
            {CALENDARS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`tab ${calendar === option.id ? "active" : ""}`}
                onClick={() => chooseCalendar(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {calendar !== "all" && (
          <div className="row">
            <label className="field-label">Period</label>
            <select value={selected} onChange={(e) => setSelected(e.target.value)}>
              {options.length === 0 && <option value="">No periods with data yet</option>}
              {options.map((option) => (
                <option
                  key={option.date_from}
                  value={`${option.date_from}|${option.date_to}`}
                >
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="export-summary">
          <div>
            <span className="export-figure">{receipts.length}</span>
            <span className="export-caption">receipts in period</span>
          </div>
          <div>
            <span className="export-figure">{money(outputVat)}</span>
            <span className="export-caption">output VAT</span>
          </div>
          <div>
            <span className="export-figure">{money(inputVat)}</span>
            <span className="export-caption">input VAT</span>
          </div>
          <div>
            <span className="export-figure">{money(Math.abs(netVat))}</span>
            <span className="export-caption">
              net VAT {netVat >= 0 ? "payable" : "credit"}
            </span>
          </div>
        </div>

        {(drafts > 0 || flagged > 0) && (
          <p className="warning-note">
            {drafts > 0 && `${drafts} receipt(s) still unconfirmed. `}
            {flagged > 0 && `${flagged} receipt(s) carry a warning. `}
            They are included in the export and marked on the VAT Register.
          </p>
        )}

        <button
          type="button"
          className="btn"
          onClick={handleDownload}
          disabled={downloading || (calendar !== "all" && !selected)}
        >
          {downloading ? "Building…" : "Download Excel workbook"}
        </button>

        {error && <p className="error">{error}</p>}
      </div>

      <div className="card">
        <h2>What's inside</h2>
        <dl className="sheet-list">
          {SHEETS.map(([name, description]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{description}</dd>
            </div>
          ))}
        </dl>
        <p className="sub">
          Dates appear in both calendars on every sheet. The Ethiopian fiscal year runs
          Hamle 1 to Sene 30, roughly 8 July to 7 July.
        </p>
      </div>
    </div>
  );
}
