import { useState } from "react";
import { api, getServer, setServer } from "../api.js";

export default function Login({ onLogin }) {
  const [role, setRole] = useState("employee");
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [server, setUrl] = useState(getServer);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setServer(server);
    try {
      const session = await api("/auth/login", { json: form });
      const roleLabel = role === "employee" ? "staff" : "admin";
      if (session.role !== role) throw new Error(`This account is not a ${roleLabel} account`);
      onLogin(session);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <h1>Site Inspection Checklist</h1>
      <div className="login-roles">
        <button
          className={role === "employee" ? "on" : ""}
          aria-pressed={role === "employee"}
          onClick={() => setRole("employee")}
        >
          Staff
        </button>
        <button
          className={`login-admin ${role === "admin" ? "on" : ""}`}
          aria-pressed={role === "admin"}
          onClick={() => setRole("admin")}
        >
          Admin
        </button>
      </div>
      <form onSubmit={submit}>
        {[["name", "Name", "text"], ["phone", "Phone number", "tel"], ["password", "Password", "password"]].map(
          ([key, label, type]) => (
            <label key={key}>
              {label}
              <input type={type} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            </label>
          )
        )}
        <details className="server-settings">
          <summary>Server settings</summary>
          <label>
            Server address
            <input type="url" required value={server} onChange={(e) => setUrl(e.target.value)} />
          </label>
        </details>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait..." : "Log in"}</button>
      </form>
    </main>
  );
}
