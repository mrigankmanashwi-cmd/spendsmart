import { useEffect, useState } from "react";
import { api } from "../api.js";

const inr = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function Summary() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [summary, setSummary] = useState(null);
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api(`/expenses/summary?month=${month}`), api("/expenses/usage")])
      .then(([s, u]) => { setSummary(s); setUsage(u.usage); setError(""); })
      .catch((err) => setError(err.message));
  }, [month]);

  if (error) return <p className="error" role="alert">{error}</p>;
  if (!summary) return <p className="muted">Loading…</p>;
  const max = Math.max(...summary.byCategory.map((r) => r.total), 1);

  return (
    <>
      <div className="toolbar">
        <h2>Spending in</h2>
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <p className="big">{inr(summary.total)}</p>
      {summary.byCategory.length === 0 && <p className="empty">Nothing recorded for this month.</p>}
      <ul className="bars">
        {summary.byCategory.map((r) => (
          <li key={r.category}>
            <span>{r.category}</span>
            <div className="bar"><div className={`fill tag-${r.category}`} style={{ width: `${(r.total / max) * 100}%` }} /></div>
            <strong>{inr(r.total)}</strong>
          </li>
        ))}
      </ul>
      {usage && (
        <p className="muted">
          AI usage: {usage.calls} calls, {usage.totalTokens.toLocaleString()} tokens
          ({usage.promptTokens.toLocaleString()} in / {usage.completionTokens.toLocaleString()} out)
        </p>
      )}
    </>
  );
}
