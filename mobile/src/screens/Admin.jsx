import { useEffect, useState } from "react";
import { api } from "../api.js";

export default function Admin() {
  const [tab, setTab] = useState("inspections");
  return (
    <>
      <div className="tabs">
        <button className={tab === "inspections" ? "on" : ""} onClick={() => setTab("inspections")}>Inspections</button>
        <button className={tab === "users" ? "on" : ""} onClick={() => setTab("users")}>Employees</button>
      </div>
      {tab === "users" ? <Users /> : <Inspections />}
    </>
  );
}

function Inspections() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api("/admin/inspections").then(setList).catch((e) => setError(e.message));
  }, []);

  if (open) return <Detail id={open} onBack={() => setOpen(null)} />;
  const categories = [...new Set(list.map((i) => i.checklist))];
  return (
    <>
      {error && <p className="error">{error}</p>}
      <div className="stats">
        <div><b>{list.length}</b>Submitted</div>
        <div><b>{list.filter((i) => i.failed).length}</b>With observations</div>
        <div><b>{list.reduce((n, i) => n + i.failed, 0)}</b>Failed items</div>
      </div>
      <select value={filter} onChange={(e) => setFilter(e.target.value)}>
        <option value="">All checklists</option>
        {categories.map((c) => <option key={c}>{c}</option>)}
      </select>
      {list.filter((i) => !filter || i.checklist === filter).map((i) => (
        <button className="item" key={i.id} onClick={() => setOpen(i.id)}>
          <span>{i.date} - {i.project}<br /><small>{i.checklist} by {i.employee}</small></span>
          {i.failed > 0 && <b className="error">{i.failed}</b>}
        </button>
      ))}
    </>
  );
}

function Detail({ id, onBack }) {
  const [item, setItem] = useState(null);
  const [photos, setPhotos] = useState({});
  const [pdf, setPdf] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/admin/inspections/${id}`)
      .then(async (data) => {
        setItem(data);
        for (const name of data.files.filter((f) => f.endsWith(".jpg") || f === "report.pdf")) {
          const url = URL.createObjectURL(await api(`/admin/inspections/${id}/files/${name}`));
          if (name === "report.pdf") setPdf(url);
          else setPhotos((p) => ({ ...p, [name.replace(".jpg", "")]: url }));
        }
      })
      .catch((e) => setError(e.message));
  }, [id]);

  return (
    <>
      <button onClick={onBack}>Back</button>
      {error && <p className="error">{error}</p>}
      {item && (
        <>
          <h2>{item.checklist}</h2>
          {Object.entries(item.data.info).map(([k, v]) => <p key={k}>{k.replaceAll("_", " ")}: <b>{v}</b></p>)}
          {pdf && <a className="primary" href={pdf} download={`report-${id.slice(0, 8)}.pdf`}>Download PDF</a>}
          {item.data.rows.map((r) => (
            <div className="card" key={r.id}>
              <small>{r.section}</small>
              <div>{r.no} {r.text}</div>
              <b className={r.failed ? "error" : ""}>{r.answer}</b> {r.detail} {r.remark}
              {photos[r.id] && <img src={photos[r.id]} alt="Proof" />}
            </div>
          ))}
        </>
      )}
    </>
  );
}

function Users() {
  const empty = { name: "", phone: "", password: "" };
  const [list, setList] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState("");
  const load = () => api("/admin/users").then(setList).catch((e) => setError(e.message));
  useEffect(() => void load(), []);

  async function add(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/admin/users", { json: form });
      setForm(empty);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <form onSubmit={add}>
        {Object.keys(empty).map((k) => (
          <label key={k}>
            {k}{k === "password" && " (8 or more characters)"}
            <input required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
          </label>
        ))}
        <button className="primary">Add employee</button>
      </form>
      {error && <p className="error">{error}</p>}
      {list.map((u) => (
        <div className="item" key={u.id}>
          <span>{u.name} - {u.phone}</span>
          <button onClick={async () => {
            if (!window.confirm(`Remove ${u.name}?`)) return;
            await api(`/admin/users/${u.id}`, { method: "DELETE" }).catch((e) => setError(e.message));
            load();
          }}>Remove</button>
        </div>
      ))}
    </>
  );
}
