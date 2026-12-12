import { useState } from "react";
import { CATEGORIES } from "./ExpenseCard.jsx";

export default function ManualForm({ onCreate }) {
  const [form, setForm] = useState({ amount: "", category: "food", note: "" });
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!(Number(form.amount) > 0)) return setError("Enter an amount greater than 0.");
    setError("");
    try {
      await onCreate({ ...form, amount: Number(form.amount) });
      setForm({ amount: "", category: "food", note: "" });
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="manual" onSubmit={submit}>
      <input type="number" placeholder="Amount" value={form.amount} onChange={set("amount")} />
      <select value={form.category} onChange={set("category")}>
        {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input placeholder="Note" value={form.note} onChange={set("note")} />
      <button className="secondary">Add manually</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
