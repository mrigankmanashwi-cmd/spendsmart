import { useState } from "react";
import { api } from "../api.js";

// Controlled input + loading and error UI states while the LLM parses the sentence.
export default function QuickAdd({ onAdded }) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    if (text.trim().length < 3) return setError("Describe the expense in a few words.");
    setError("");
    setLoading(true);
    try {
      const { expense } = await api("/expenses/parse", { method: "POST", body: { text } });
      onAdded(expense);
      setText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="quickadd" onSubmit={submit}>
      <input
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paid ₹250 for lunch with friends yesterday"
        disabled={loading}
        aria-label="Describe an expense"
      />
      <button disabled={loading}>{loading ? "Reading…" : "Add expense"}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
