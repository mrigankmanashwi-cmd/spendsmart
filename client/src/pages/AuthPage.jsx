import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  // Form validation (client side)
  function validate() {
    if (!isLogin && form.name.trim().length < 2) return "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return "Enter a valid email address.";
    if (form.password.length < 6) return "Password must be at least 6 characters.";
    return "";
  }

  async function submit(e) {
    e.preventDefault();
    const problem = validate();
    if (problem) return setError(problem);
    setError("");
    setLoading(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await register(form.name, form.email, form.password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth">
      <h1>SpendSmart</h1>
      <p className="lead">Type what you spent. We'll sort it out.</p>
      <form onSubmit={submit}>
        {!isLogin && <input placeholder="Name" value={form.name} onChange={set("name")} />}
        <input placeholder="Email" type="email" value={form.email} onChange={set("email")} />
        <input placeholder="Password" type="password" value={form.password} onChange={set("password")} />
        {error && <p className="error" role="alert">{error}</p>}
        <button disabled={loading}>{loading ? "Please wait…" : isLogin ? "Log in" : "Create account"}</button>
      </form>
      <p>
        {isLogin ? <>New here? <Link to="/register">Create an account</Link></> : <>Have an account? <Link to="/login">Log in</Link></>}
      </p>
    </div>
  );
}
