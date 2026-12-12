import { useEffect, useState } from "react";
import { api } from "../api.js";
import QuickAdd from "../components/QuickAdd.jsx";
import ManualForm from "../components/ManualForm.jsx";
import ExpenseList from "../components/ExpenseList.jsx";
import { CATEGORIES } from "../components/ExpenseCard.jsx";
import { useDebounce } from "../hooks/useDebounce.js";

export default function Dashboard() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const debouncedFilter = useDebounce(filter);

  // useEffect: fetch from the API on load and whenever the filter changes.
  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const q = debouncedFilter ? `?category=${debouncedFilter}` : "";
        const data = await api(`/expenses${q}`);
        if (!cancelled) { setExpenses(data.expenses); setError(""); }
      } catch (err) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [debouncedFilter]);

  const addToList = (e) => setExpenses((prev) => [e, ...prev]);
  async function create(body) {
    const { expense } = await api("/expenses", { method: "POST", body });
    addToList(expense);
  }
  async function update(id, body) {
    const { expense } = await api(`/expenses/${id}`, { method: "PUT", body });
    setExpenses((prev) => prev.map((x) => (x._id === id ? expense : x)));
  }
  async function remove(id) {
    await api(`/expenses/${id}`, { method: "DELETE" });
    setExpenses((prev) => prev.filter((x) => x._id !== id));
  }

  return (
    <>
      <QuickAdd onAdded={addToList} />
      <ManualForm onCreate={create} />
      <div className="toolbar">
        <h2>Your expenses</h2>
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {loading ? <p className="muted">Loading…</p> : <ExpenseList expenses={expenses} onUpdate={update} onDelete={remove} />}
    </>
  );
}
