import { useState } from "react";
import PhotoInput from "../components/PhotoInput.jsx";
import { missing, visibleQuestions } from "../rules.js";

const LABELS = { YES: "Yes", NO: "No", NA: "N/A" };

export default function Chat({ checklist, answers, onAnswer, onDone, startAt }) {
  const questions = visibleQuestions(checklist, answers);
  const [index, setIndex] = useState(() => {
    const at = questions.findIndex((q) => (startAt ? q.id === startAt : missing(q, answers[q.id])));
    return at < 0 ? 0 : at;
  });
  const i = Math.min(index, questions.length - 1);
  const q = questions[i];
  const given = answers[q.id] || {};
  const update = (change) => onAnswer(q.id, { ...given, ...change });
  const problem = given.answer && given.answer === q.problem_answer;
  const detail = q.detail && given.answer && given.answer !== "NA" && [given.answer, "ANY"].includes(q.detail.on);
  const need = missing(q, given);

  return (
    <div>
      <progress max={questions.length} value={i + 1} />
      <p className="muted">{checklist.name} - {i + 1} of {questions.length}</p>
      {questions.slice(Math.max(0, i - 2), i).map((p) => (
        <div key={p.id}>
          <div className="bubble bot">{p.no} {p.text}</div>
          <div className="bubble me">{LABELS[answers[p.id]?.answer] || "-"}</div>
        </div>
      ))}
      <div className="bubble bot current">
        <small>{q.section} {q.group}</small>
        <div>{q.no && `${q.no}. `}{q.text}</div>
      </div>
      <div className="answers">
        {Object.entries(LABELS).map(([value, label]) => (
          <button key={value} className={given.answer === value ? "on" : ""} onClick={() => update({ answer: value })}>
            {label}
          </button>
        ))}
      </div>
      {given.answer && (
        <>
          {problem && <p className="error">This is an observation. What is the problem?</p>}
          {detail && (
            <label>
              {q.detail.label}
              <input value={given.detail || ""} onChange={(e) => update({ detail: e.target.value })} />
            </label>
          )}
          <label>
            {problem ? "Deviation / observation (required)" : "Remarks (optional)"}
            <textarea value={given.remark || ""} onChange={(e) => update({ remark: e.target.value })} />
          </label>
          <PhotoInput value={given.photo} onChange={(photo) => update({ photo })} />
        </>
      )}
      <div className="row">
        <button disabled={i === 0} onClick={() => setIndex(i - 1)}>Back</button>
        <button className="primary" disabled={!!need} onClick={() => (i + 1 < questions.length ? setIndex(i + 1) : onDone())}>
          {i + 1 < questions.length ? "Next" : "Review"}
        </button>
      </div>
    </div>
  );
}
