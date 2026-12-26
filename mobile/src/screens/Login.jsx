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
      if (session.role !== role) throw new Error(`This account is not an ${role} account`);
      onLogin(session);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <h1>Site Inspection Checklist</h1>
      <div className="tabs">
        {["employee", "admin"].map((r) => (
          <button key={r} className={role === r ? "on" : ""} onClick={() => setRole(r)}>
            {r === "admin" ? "Admin" : "Employee"}
          </button>
        ))}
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
        <label>
          Server address
          <input type="url" required value={server} onChange={(e) => setUrl(e.target.value)} />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait..." : "Log in"}</button>
      </form>
    </main>
  );
}
