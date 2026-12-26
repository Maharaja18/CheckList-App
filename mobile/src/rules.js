export const allQuestions = (checklist) =>
  checklist.sections.flatMap((s) => s.questions.map((q) => ({ ...q, section: `${s.no} ${s.title}`.trim() })));

// Questions that apply, given the answers so far ("If no, ..." questions appear only when needed).
export function visibleQuestions(checklist, answers) {
  const seen = {};
  return allQuestions(checklist).filter((q) => {
    if (q.show_if && seen[q.show_if.id] !== q.show_if.answer) return false;
    seen[q.id] = answers[q.id]?.answer;
    return true;
  });
}

export function missing(q, given) {
  if (!given?.answer) return "Choose an answer";
  if (given.answer === q.problem_answer && !given.remark?.trim()) return "Describe the problem";
  const d = q.detail;
  if (d && given.answer !== "NA" && (d.on === given.answer || d.on === "ANY") && !given.detail?.trim()) return d.label;
  return "";
}
