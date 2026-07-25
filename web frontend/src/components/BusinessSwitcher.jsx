import { useEffect, useState } from "react";
import { listBusinesses, createBusiness } from "../api";

// Lets the accounting-firm user pick which client business they're
// currently logging entries for, or add a new client. This is the
// actual UI expression of the multi-tenant backend we built earlier —
// without this, there'd be no way to ever see business_id=2's data.

export default function BusinessSwitcher({ selectedId, onSelect }) {
  const [businesses, setBusinesses] = useState([]);
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("B");
  const [showAddForm, setShowAddForm] = useState(false);

  async function refresh() {
    const list = await listBusinesses();
    setBusinesses(list);
    // Auto-select the first business if nothing is selected yet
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

  return (
    <div className="business-switcher">
      <select
        value={selectedId || ""}
        onChange={(e) => onSelect(Number(e.target.value))}
      >
        {businesses.length === 0 && <option value="">No businesses yet</option>}
        {businesses.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name} (Category {b.tax_category})
          </option>
        ))}
      </select>

      {!showAddForm ? (
        <button className="btn secondary small" onClick={() => setShowAddForm(true)}>
          + Add client
        </button>
      ) : (
        <div className="add-business-form">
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
          <button className="btn small" onClick={handleAdd}>Save</button>
          <button className="btn secondary small" onClick={() => setShowAddForm(false)}>Cancel</button>
        </div>
      )}
    </div>
  );
}
