import { useState } from "react";
import { Capacitor } from "@capacitor/core";
import { api } from "../api.js";
import { getServer } from "../server.js";

export default function Login({ onLogin, onChangeServer }) {
  const [role, setRole] = useState("employee");
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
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
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Please wait..." : "Log in"}</button>
      </form>
      {Capacitor.isNativePlatform() && (
        <p className="server-line">
          <span>{getServer() ? "Server address set" : "Server not configured"}</span>
          <button className="text-button" onClick={onChangeServer}>
            Change
          </button>
        </p>
      )}
    </main>
  );
}
