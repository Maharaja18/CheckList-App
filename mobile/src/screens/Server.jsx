import { useState } from "react";
import { checkServer, getServer, isPlainPublic, normalizeServer, saveServer } from "../server.js";

export default function Server({ onDone }) {
  const current = getServer();
  const [address, setAddress] = useState(current);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function connect(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const server = normalizeServer(address);
      if (isPlainPublic(server)) {
        throw new Error("Use an HTTPS address for internet servers. Unencrypted HTTP can expose passwords.");
      }
      await checkServer(server);
      saveServer(server);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="login server-setup">
      <p className="eyebrow">FIRST-TIME SETUP</p>
      <h1>Connect to your checklist server</h1>
      <p className="muted">Enter the address of the computer or hosted server running the checklist API.</p>
      <form onSubmit={connect}>
        <label>
          Server address
          <input
            type="text"
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            required
            placeholder="192.168.1.5:8000 or https://api.example.com"
            value={address}
            onChange={(event) => setAddress(event.target.value)}
          />
        </label>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? "Checking server..." : "Save and connect"}</button>
      </form>
      {current && <button className="text-button" onClick={onDone}>Cancel</button>}
    </main>
  );
}
