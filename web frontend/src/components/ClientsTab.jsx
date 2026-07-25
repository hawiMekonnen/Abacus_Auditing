import { useEffect, useRef, useState } from "react";
import { listBusinesses, createBusiness } from "../api";
import { clientPortalUrl, copyText } from "../clientLink";

export default function ClientsTab({ selectedId, onSelect, searchQuery }) {
  const [businesses, setBusinesses] = useState([]);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("B");
  const [showAddForm, setShowAddForm] = useState(false);
  const [copiedId, setCopiedId] = useState(null);
  const copyTimer = useRef(null);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  async function handleCopyLink(businessId) {
    const url = clientPortalUrl(businessId);
    if (!(await copyText(url))) {
      // Nothing was copied, so put the link somewhere it can be selected.
      window.prompt("Copy this link and send it to your client:", url);
      return;
    }
    setCopiedId(businessId);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopiedId(null), 2000);
  }

  async function refresh() {
    const list = await listBusinesses();
    setBusinesses(list);
    if (!selectedId && list.length > 0) {
      onSelect(list[0].id);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function handleAdd() {
    if (!newName.trim()) return;
    const biz = await createBusiness(newName, newCategory);
    setNewName("");
    setShowAddForm(false);
    await refresh();
    onSelect(biz.id);
  }

  const filtered = businesses.filter((b) =>
    b.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="clients-page">
      <div className="page-actions">
        {!showAddForm ? (
          <button type="button" className="btn" onClick={() => setShowAddForm(true)}>
            + Add New Client
          </button>
        ) : (
          <div className="add-client-form">
            <input
              type="text"
              placeholder="Business name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
            />
            <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
              <option value="B">Category B</option>
              <option value="A">Category A</option>
            </select>
            <button type="button" className="btn small" onClick={handleAdd}>Save</button>
            <button type="button" className="btn secondary small" onClick={() => setShowAddForm(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>

      <div className="panel">
        {filtered.length === 0 ? (
          <div className="empty-panel">
            <p>No clients found{searchQuery ? ` matching "${searchQuery}"` : ""}.</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Client</th>
                <th>Tax Category</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className={selectedId === b.id ? "row-selected" : ""}>
                  <td>
                    <strong>{b.name}</strong>
                  </td>
                  <td>
                    <span className={`badge ${b.tax_category === "A" ? "blue" : "navy"}`}>
                      Category {b.tax_category}
                    </span>
                  </td>
                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="link-btn"
                        onClick={() => onSelect(b.id)}
                      >
                        {selectedId === b.id ? "Selected" : "Select"}
                      </button>
                      <button
                        type="button"
                        className={`link-btn${copiedId === b.id ? " copied" : ""}`}
                        onClick={() => handleCopyLink(b.id)}
                        title={`Send this to ${b.name} so they can log from their phone`}
                      >
                        {copiedId === b.id ? "Copied ✓" : "Copy client link"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
