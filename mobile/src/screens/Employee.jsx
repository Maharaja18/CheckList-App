import { useEffect, useState } from "react";
import { api } from "../api.js";
import Tables from "../components/Tables.jsx";
import { clearDraft, loadDraft, saveDraft } from "../draft.js";
import { missing, visibleQuestions } from "../rules.js";
import Chat from "./Chat.jsx";

const newId = () =>
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
  );

export default function Employee({ user }) {
  const [checklists, setChecklists] = useState([]);
  const [draft, setDraft] = useState(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [step, setStep] = useState("pick");
  const [startAt, setStartAt] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api("/checklists"), loadDraft(user.name)])
      .then(([available, saved]) => {
        if (!active) return;
        setChecklists(available);
        setDraft(saved || null);
        setLoadError("");
      })
      .catch((e) => {
        if (active) setLoadError(e.message);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [user.name, loadAttempt]);

  const change = (next) => {
    setDraft(next);
    saveDraft(user.name, next).catch(() => setMessage("Could not keep a copy on this phone"));
  };
  const checklist = draft && checklists.find((c) => c.id === draft.checklist_id);

  if (!ready) return <p className="muted">Loading inspections...</p>;
  if (loadError)
    return (
      <>
        <p className="error">{loadError}</p>
        <button
          className="primary"
          onClick={() => {
            setReady(false);
            setLoadAttempt((attempt) => attempt + 1);
          }}
        >
          Try again
        </button>
      </>
    );

  function start(c) {
    if (draft && !window.confirm("Delete the unsent inspection and start a new one?")) return;
    const today = new Date().toLocaleDateString("en-CA");
    const info = { date: today };
    change({ id: newId(), checklist_id: c.id, info, answers: {}, fields: {}, tables: {}, remarks: "" });
    setMessage("");
    setStep("details");
  }

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const form = new FormData();
      const answers = {};
      for (const q of visibleQuestions(checklist, draft.answers)) {
        const { photo, ...rest } = draft.answers[q.id] || {};
        answers[q.id] = rest;
        if (photo) form.append("photos", await (await fetch(photo)).blob(), `${q.id}.jpg`);
      }
      form.append("payload", JSON.stringify({ ...draft, answers }));
      await api("/inspections", { method: "POST", body: form });
      await clearDraft(user.name);
      setDraft(null);
      setStep("pick");
      setMessage("Inspection submitted.");
    } catch (e) {
      setMessage(e.message);
    }
    setBusy(false);
  }

  if (step === "pick" || !checklist)
    return (
      <>
        {message && <p className="notice">{message}</p>}
        {checklist && (
          <button className="primary" onClick={() => setStep("details")}>
            Continue unsent: {checklist.name}
          </button>
        )}
        <h2>Which inspection?</h2>
        {checklists.map((c) => (
          <button className="item" key={c.id} onClick={() => start(c)}>{c.name}</button>
        ))}
      </>
    );

  if (step === "details") {
    const complete = checklist.info_fields.every((f) => draft.info[f]?.trim());
    return (
      <>
        <h2>{checklist.title}</h2>
        {checklist.info_fields.map((f) => (
          <label key={f}>
            {f.replaceAll("_", " ")}
            <input
              type={f === "date" ? "date" : "text"}
              value={draft.info[f] || ""}
              onChange={(e) => change({ ...draft, info: { ...draft.info, [f]: e.target.value } })}
            />
          </label>
        ))}
        <div className="row">
          <button onClick={() => setStep("pick")}>Back</button>
          <button
            className="primary"
            disabled={!complete}
            onClick={() => (setStartAt(""), setStep(checklist.sections.length ? "chat" : "review"))}
          >
            Start
          </button>
        </div>
      </>
    );
  }

  if (step === "chat")
    return (
      <Chat
        checklist={checklist}
        answers={draft.answers}
        startAt={startAt}
        onAnswer={(id, value) => change({ ...draft, answers: { ...draft.answers, [id]: value } })}
        onDone={() => setStep("review")}
      />
    );

  const questions = visibleQuestions(checklist, draft.answers);
  const open = questions.filter((q) => missing(q, draft.answers[q.id]));
  return (
    <>
      <h2>Review: {checklist.name}</h2>
      {open.length > 0 && <p className="error">{open.length} question(s) incomplete</p>}
      {questions.map((q) => (
        <button className="item" key={q.id} onClick={() => (setStartAt(q.id), setStep("chat"))}>
          <span>{q.no} {q.text}</span>
          <b className={draft.answers[q.id]?.answer === q.problem_answer ? "error" : ""}>
            {draft.answers[q.id]?.answer || "?"}
          </b>
        </button>
      ))}
      <Tables checklist={checklist} draft={draft} onChange={change} />
      <label>
        General remarks
        <textarea value={draft.remarks} onChange={(e) => change({ ...draft, remarks: e.target.value })} />
      </label>
      {message && <p className="error">{message}</p>}
      <div className="row">
        <button onClick={() => setStep("details")}>Back</button>
        <button className="primary" disabled={busy || open.length > 0} onClick={submit}>
          {busy ? "Uploading..." : "Submit"}
        </button>
      </div>
    </>
  );
}
