export default function Tables({ checklist, draft, onChange }) {
  const setField = (key, value) => onChange({ ...draft, fields: { ...draft.fields, [key]: value } });
  const setRows = (id, rows) => onChange({ ...draft, tables: { ...draft.tables, [id]: rows } });
  return (
    <>
      {checklist.fields.map((f) => (
        <label key={f}>
          {f}
          <input value={draft.fields[f] || ""} onChange={(e) => setField(f, e.target.value)} />
        </label>
      ))}
      {checklist.tables.map((t) => {
        const rows = draft.tables[t.id] || [];
        return (
          <section key={t.id}>
            <h3>{t.title}</h3>
            {rows.map((row, i) => (
              <div className="card" key={i}>
                <b>Record {i + 1}</b>
                {t.columns.map((c) => (
                  <label key={c}>
                    {c}
                    <input
                      value={row[c] || ""}
                      onChange={(e) => setRows(t.id, rows.map((r, j) => (j === i ? { ...r, [c]: e.target.value } : r)))}
                    />
                  </label>
                ))}
                <button onClick={() => setRows(t.id, rows.filter((_, j) => j !== i))}>Delete record</button>
              </div>
            ))}
            <button onClick={() => setRows(t.id, [...rows, {}])}>Add record</button>
          </section>
        );
      })}
    </>
  );
}
