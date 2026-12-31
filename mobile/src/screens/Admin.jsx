import { useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { saveBlob } from "../download.js";

export default function Admin() {
  const [tab, setTab] = useState("inspections");
  return (
    <div className="admin-shell">
      <div className="admin-heading">
        <div>
          <p className="eyebrow">SITE OPERATIONS</p>
          <h1>Inspection workspace</h1>
          <p className="muted">Review site activity, observations, and staff.</p>
        </div>
        <div className="admin-nav" aria-label="Admin sections">
          <button className={tab === "inspections" ? "on" : ""} onClick={() => setTab("inspections")}>
            Inspections
          </button>
          <button className={tab === "users" ? "on" : ""} onClick={() => setTab("users")}>
            Staff
          </button>
        </div>
      </div>
      {tab === "users" ? <Users /> : <Inspections />}
    </div>
  );
}

function Inspections() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  const [search, setSearch] = useState("");
  const [checklistFilter, setChecklistFilter] = useState("");
  const [staffFilter, setStaffFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [observationsOnly, setObservationsOnly] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = () => {
    setLoading(true);
    setError("");
    api("/admin/inspections")
      .then(setList)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => void load(), []);

  const checklists = [...new Set(list.map((item) => item.checklist))].sort();
  const staff = [...new Set(list.map((item) => item.employee))].sort();
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return list.filter((item) => {
      const matchesSearch = !term || [item.project, item.checklist, item.employee, item.date]
        .some((value) => String(value || "").toLowerCase().includes(term));
      return matchesSearch &&
        (!checklistFilter || item.checklist === checklistFilter) &&
        (!staffFilter || item.employee === staffFilter) &&
        (!fromDate || item.date >= fromDate) &&
        (!toDate || item.date <= toDate) &&
        (!observationsOnly || item.failed > 0);
    });
  }, [list, search, checklistFilter, staffFilter, fromDate, toDate, observationsOnly]);

  const days = useMemo(() => {
    const today = new Date();
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6);
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      return {
        key,
        label: day.toLocaleDateString(undefined, { weekday: "short" }),
        count: list.filter((item) => String(item.date || "").slice(0, 10) === key).length,
      };
    });
  }, [list]);
  const checklistCounts = checklists.map((name) => ({
    name,
    count: list.filter((item) => item.checklist === name).length,
  }));
  const maxDay = Math.max(1, ...days.map((day) => day.count));
  const maxChecklist = Math.max(1, ...checklistCounts.map((item) => item.count));

  async function exportExcel() {
    setExporting(true);
    setError("");
    try {
      const ids = filtered.map((item) => item.id).join(",");
      const blob = await api(`/admin/inspections/export.xlsx?ids=${encodeURIComponent(ids)}`);
      await saveBlob(blob, `site-inspections-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      setError(e.message);
    } finally {
      setExporting(false);
    }
  }

  if (open) return <Detail id={open} onBack={() => setOpen(null)} />;

  return (
    <>
      {error && <p className="error admin-alert">{error}</p>}
      <section className="stats admin-stats" aria-label="Inspection overview">
        <Stat label="Submitted inspections" value={list.length} tone="teal" />
        <Stat label="With observations" value={list.filter((item) => item.failed > 0).length} tone="orange" />
        <Stat label="Failed checklist items" value={list.reduce((total, item) => total + item.failed, 0)} tone="blue" />
        <Stat label="Last 7 days" value={days.reduce((total, day) => total + day.count, 0)} tone="sand" />
      </section>

      <section className="analytics-grid">
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">ACTIVITY</p><h2>Last 7 days</h2></div>
            <span className="chart-total">{days.reduce((total, day) => total + day.count, 0)} total</span>
          </div>
          <div className="week-chart" role="img" aria-label="Inspection submissions during the last 7 days">
            {days.map((day) => (
              <div className="week-column" key={day.key} title={`${day.count} inspections`}>
                <span>{day.count}</span>
                <div className="week-track"><i style={{ height: `${Math.max(4, (day.count / maxDay) * 100)}%` }} /></div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="panel chart-panel">
          <div className="panel-heading">
            <div><p className="eyebrow">BREAKDOWN</p><h2>By checklist</h2></div>
            <span className="chart-total">{checklistCounts.length} forms</span>
          </div>
          {checklistCounts.length === 0 ? (
            <p className="empty-chart">Checklist activity will appear here after the first submission.</p>
          ) : (
            <div className="checklist-chart">
              {checklistCounts.slice(0, 5).map((item) => (
                <div className="checklist-bar-row" key={item.name} title={`${item.name}: ${item.count}`}>
                  <span>{item.name}</span>
                  <div className="checklist-bar-track"><i style={{ width: `${(item.count / maxChecklist) * 100}%` }} /></div>
                  <b>{item.count}</b>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="panel inspections-panel">
        <div className="panel-heading list-heading">
          <div><p className="eyebrow">RECORDS</p><h2>Inspections</h2></div>
          <button className="primary export-button" disabled={!filtered.length || exporting} onClick={exportExcel}>
            {exporting ? "Preparing Excel..." : "Export filtered to Excel"}
          </button>
        </div>
        <div className="filter-grid">
          <label className="search-field">Search
            <input type="search" placeholder="Project, checklist, staff..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
          <label>Checklist
            <select value={checklistFilter} onChange={(e) => setChecklistFilter(e.target.value)}>
              <option value="">All checklists</option>
              {checklists.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>Staff
            <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)}>
              <option value="">All staff</option>
              {staff.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <label>From
            <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          </label>
          <label>To
            <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
          </label>
          <button
            className={`filter-toggle ${observationsOnly ? "on" : ""}`}
            aria-pressed={observationsOnly}
            onClick={() => setObservationsOnly((value) => !value)}
          >
            Observations only
          </button>
        </div>
        <div className="results-caption">
          <span>Showing <b>{filtered.length}</b> of {list.length} inspections</span>
          <button className="text-button" onClick={() => {
            setSearch("");
            setChecklistFilter("");
            setStaffFilter("");
            setFromDate("");
            setToDate("");
            setObservationsOnly(false);
          }}>Clear filters</button>
        </div>
        {loading ? <p className="empty-state">Loading inspections...</p> : filtered.length === 0 ? (
          <div className="empty-state">
            <b>{list.length ? "No matching inspections" : "No inspections submitted yet"}</b>
            <span>{list.length ? "Adjust or clear the filters to see more records." : "Submitted staff inspections will appear here."}</span>
          </div>
        ) : (
          <div className="inspection-list">
            {filtered.map((item) => (
              <button className="inspection-row" key={item.id} onClick={() => setOpen(item.id)}>
                <span className="inspection-date">{item.date || "No date"}</span>
                <span className="inspection-main">
                  <b>{item.project || "Unnamed project"}</b>
                  <small>{item.checklist} · Staff: {item.employee}</small>
                </span>
                <span className={`observation-badge ${item.failed ? "has-observations" : ""}`}>
                  {item.failed ? `${item.failed} observations` : "Clear"}
                </span>
                <span className="row-arrow" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function Stat({ label, value, tone }) {
  return <div className={`stat-card stat-${tone}`}><span>{label}</span><b>{value}</b></div>;
}

function Detail({ id, onBack }) {
  const [item, setItem] = useState(null);
  const [photos, setPhotos] = useState({});
  const [pdf, setPdf] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const objectUrls = [];
    async function load() {
      try {
        const data = await api(`/admin/inspections/${id}`);
        if (!active) return;
        setItem(data);
        const files = await Promise.all(data.files
          .filter((name) => name.endsWith(".jpg") || name === "report.pdf")
          .map(async (name) => {
            const blob = await api(`/admin/inspections/${id}/files/${name}`);
            if (name === "report.pdf") return { name, blob };
            const url = URL.createObjectURL(blob);
            objectUrls.push(url);
            return { name, url };
          }));
        if (!active) return;
        setPdf(files.find((file) => file.name === "report.pdf")?.blob || null);
        setPhotos(Object.fromEntries(files.filter((file) => file.name.endsWith(".jpg"))
          .map((file) => [file.name.replace(".jpg", ""), file.url])));
      } catch (e) {
        if (active) setError(e.message);
      }
    }
    load();
    return () => {
      active = false;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [id]);

  return (
    <section className="panel detail-panel">
      <div className="panel-heading">
        <div><p className="eyebrow">INSPECTION RECORD</p><h2>{item?.checklist || "Loading inspection..."}</h2></div>
        <button className="secondary-button" onClick={onBack}>Back to inspections</button>
      </div>
      {error && <p className="error admin-alert">{error}</p>}
      {item && (
        <>
          <div className="detail-meta">
            {Object.entries(item.data.info).map(([key, value]) => (
              <div className="meta-item" key={key}><span>{key.replace(/_/g, " ")}</span><b>{value || "—"}</b></div>
            ))}
            <div className="meta-item"><span>Staff member</span><b>{item.employee}</b></div>
            <div className="meta-item"><span>Observations</span><b>{item.failed}</b></div>
          </div>
          {pdf && (
            <button
              className="primary download-report"
              onClick={() => saveBlob(pdf, `report-${id.slice(0, 8)}.pdf`).catch((e) => setError(e.message))}
            >
              Download PDF report
            </button>
          )}
          {item.data.fields && Object.keys(item.data.fields).length > 0 && (
            <div className="detail-section">
              <h3>Additional details</h3>
              <div className="detail-meta">
                {Object.entries(item.data.fields).map(([key, value]) => (
                  <div className="meta-item" key={key}><span>{key}</span><b>{value || "—"}</b></div>
                ))}
              </div>
            </div>
          )}
          <div className="detail-section">
            <h3>Checklist answers</h3>
            {item.data.rows.length === 0 ? <p className="muted">No question answers in this record.</p> : (
              <div className="answer-list">
                {item.data.rows.map((row) => (
                  <article className={`answer-card ${row.failed ? "answer-failed" : ""}`} key={row.id}>
                    <div className="answer-card-heading">
                      <span>{row.section}</span>
                      <b className={row.failed ? "answer-flag" : "answer-clear"}>{row.failed ? "Observation" : "Clear"}</b>
                    </div>
                    <h4>{row.no} {row.text}</h4>
                    <p className="answer-value">Answer: <b>{row.answer}</b></p>
                    {row.detail && <p><b>Details:</b> {row.detail}</p>}
                    {row.remark && <p><b>Remarks:</b> {row.remark}</p>}
                    {photos[row.id] && <img src={photos[row.id]} alt={`Proof for ${row.no}`} />}
                  </article>
                ))}
              </div>
            )}
          </div>
          {item.data.tables && Object.entries(item.data.tables).filter(([, rows]) => rows.length).map(([name, rows]) => {
            const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
            return (
              <div className="detail-section" key={name}>
                <h3>{name.replace(/_/g, " ")}</h3>
                <div className="table-scroll">
                  <table><thead><tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr></thead>
                    <tbody>{rows.map((row, index) => (
                      <tr key={index}>{columns.map((column) => <td key={column}>{row[column] || "—"}</td>)}</tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            );
          })}
          {item.data.remarks && <div className="detail-section"><h3>General remarks</h3><p>{item.data.remarks}</p></div>}
        </>
      )}
    </section>
  );
}

function Users() {
  const [list, setList] = useState([]);
  const [form, setForm] = useState({ name: "", phone: "", password: "" });
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(null);

  const load = () => {
    setLoading(true);
    api("/admin/users")
      .then(setList)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => void load(), []);

  const visible = list.filter((user) =>
    `${user.name} ${user.phone}`.toLowerCase().includes(search.trim().toLowerCase()));

  async function add(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await api("/admin/users", { json: form });
      setForm({ name: "", phone: "", password: "" });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(user) {
    if (!window.confirm(`Remove staff member ${user.name}?`)) return;
    setError("");
    setRemoving(user.id);
    try {
      await api(`/admin/users/${user.id}`, { method: "DELETE" });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setRemoving(null);
    }
  }

  return (
    <section className="panel staff-panel">
      {error && <p className="error admin-alert">{error}</p>}
      <div className="panel-heading">
        <div><p className="eyebrow">PEOPLE</p><h2>Staff management</h2></div>
        <span className="staff-count">{list.length} staff members</span>
      </div>
      <form className="staff-form" onSubmit={add}>
        <label>Name
          <input required minLength="2" maxLength="100" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label>Phone number
          <input required minLength="6" maxLength="20" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </label>
        <label>Temporary password
          <input required minLength="8" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        </label>
        <button className="primary" disabled={saving}>{saving ? "Adding..." : "Add staff member"}</button>
      </form>
      <div className="staff-toolbar">
        <label className="search-field">Find staff
          <input type="search" placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button className="secondary-button" onClick={load} disabled={loading}>Refresh list</button>
      </div>
      {loading ? <p className="empty-state">Loading staff...</p> : visible.length === 0 ? (
        <div className="empty-state">
          <b>{list.length ? "No staff match your search" : "No staff added yet"}</b>
          <span>{list.length ? "Try another name or phone number." : "Use the form above to add your first staff account."}</span>
        </div>
      ) : (
        <div className="staff-list">
          {visible.map((user) => (
            <div className="staff-row" key={user.id}>
              <span className="staff-avatar">{user.name.trim().charAt(0).toUpperCase()}</span>
              <span className="staff-main"><b>{user.name}</b><small>{user.phone}</small></span>
              <button className="danger-button" disabled={removing === user.id} onClick={() => remove(user)}>
                {removing === user.id ? "Removing..." : "Remove"}
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
