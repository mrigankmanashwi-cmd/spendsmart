import { useState } from "react";
import { api } from "../api.js";

export default function Assistant() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  async function ask(e) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setLoading(true);
    try {
      const { answer } = await api("/expenses/chat", { method: "POST", body: { question: q } });
      setMessages((m) => [...m, { role: "bot", text: answer }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "error", text: err.message }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <h2>Ask about your spending</h2>
      <div className="chat">
        {messages.length === 0 && <p className="empty">Try “How much did I spend on food this month?”</p>}
        {messages.map((m, i) => <p key={i} className={`msg ${m.role}`}>{m.text}</p>)}
        {loading && <p className="msg bot muted">Checking your expenses…</p>}
      </div>
      <form className="quickadd" onSubmit={ask}>
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask a question" disabled={loading} />
        <button disabled={loading}>Ask</button>
      </form>
    </>
  );
}
