import { useState } from "react";

export const CATEGORIES = ["food", "travel", "shopping", "bills", "entertainment", "health", "other"];
const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function ExpenseCard({ expense, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ amount: expense.amount, category: expense.category, note: expense.note });

  async function save() {
    await onUpdate(expense._id, { ...draft, amount: Number(draft.amount), date: expense.date });
    setEditing(false);
  }

  if (editing) {
    return (
      <li className="row editing">
        <input type="number" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
        <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })}>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
        <button onClick={save}>Save</button>
        <button className="link" onClick={() => setEditing(false)}>Cancel</button>
      </li>
    );
  }

  return (
    <li className="row">
      <span className="amount">{inr(expense.amount)}</span>
      <span className={`tag tag-${expense.category}`}>{expense.category}</span>
      <span className="note">
        {expense.note || "No note"}
        {expense.source === "llm" && <small className="ai"> added by AI</small>}
      </span>
      <time>{new Date(expense.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</time>
      <button className="link" onClick={() => setEditing(true)}>Edit</button>
      <button
        className="link danger"
        onClick={() => window.confirm("Delete this expense?") && onDelete(expense._id)}
      >
        Delete
      </button>
    </li>
  );
}