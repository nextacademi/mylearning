"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, ClipboardList, FileUp, Pencil, Plus, QrCode, Trash2, Users } from "lucide-react";
import { subscribeTeacherCourses } from "../../lib/teacher-data";
import { subscribeCourses } from "../../lib/room-booking-data";
import { subscribeModules } from "../../lib/course-modules-data";
import {
  createQuiz, deleteQuiz, getCachedManagerQuizzes, loadQuizAnswerKey, setQuizStatus, subscribeAllQuizzes,
  subscribeQuizAttemptsForQuiz, subscribeQuizAttemptsForTeacher, subscribeTeacherQuizzes, updateQuiz,
} from "../../lib/exam-data";
import {
  compareQuizTitles, isNumberQuestion, MAX_EXPLANATION, MAX_OPTION_TEXT, MAX_OPTIONS, MAX_PASSAGE_BODY, MAX_PASSAGE_INSTRUCTIONS,
  MAX_PASSAGE_TITLE, MAX_QUESTION_TEXT, MIN_OPTIONS, newPassageId, NUMBER_TYPE, quizLockMode,
} from "../../lib/exam-shared";
import { ResultView } from "./ExamScreens";
import { useToast } from "../ui/Toast";
import { useConfirm } from "../ui/ConfirmDialog";
import { SkeletonGrid } from "../ui/Skeleton";
import { LayoutToggle, StaffAssignments } from "./AssignmentsPanel";
import ImportExamsDialog from "./ImportExamsDialog";
import { ExamLinkRow, ExamQrThumb, examUrl } from "./ExamShareLink";
import JoinQrDialog from "../training/JoinQrDialog";
import { useSessionTab } from "../../lib/page-refresh";

const MODEL_TEST_TABS = ["Model Test", "Assignment"];

const LABEL = "grid gap-1 text-xs font-bold text-muted";
const FIELD = "rounded-xl border border-border-subtle bg-card px-3 py-2.5 text-sm font-normal text-ink outline-none focus:ring-2 focus:ring-primary";
const blankQuestion = () => ({ text: "", options: ["", ""], correctOptionIndex: 0 });
const blankPassage = () => ({ id: newPassageId(), title: "", instructions: "", body: "" });
const blankForm = () => ({ courseId: "", moduleId: "", title: "", description: "", timeLimitMinutes: "", maxAttempts: "1", passages: [], questions: [blankQuestion()] });
const passageLabel = (passage, index) => passage.title || `Passage ${index + 1}`;

function Dialog({ title, children, onClose, wide }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4" role="dialog" aria-modal="true">
      <div className={`max-h-[92vh] w-full overflow-y-auto rounded-3xl bg-card p-6 shadow-2xl ${wide ? "max-w-3xl" : "max-w-lg"}`}>
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          <button type="button" onClick={onClose} className="text-xl text-muted" aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PassageEditor({ passage, index, onChange, onRemove }) {
  function setField(field) {
    return (e) => onChange(index, { ...passage, [field]: e.target.value });
  }
  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle bg-page p-4">
      <div className="flex items-start justify-between gap-3">
        <label className={`${LABEL} flex-1`}>
          Passage {index + 1} title <span className="font-normal text-subtle">(optional)</span>
          <input value={passage.title} onChange={setField("title")} maxLength={MAX_PASSAGE_TITLE} className={FIELD} placeholder="A Lucky Day" />
        </label>
        <button type="button" onClick={() => onRemove(index)} className="mt-6 rounded-lg p-1.5 text-muted hover:bg-active hover:text-primary" aria-label={`Remove passage ${index + 1}`}>
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <label className={LABEL}>
        Instructions <span className="font-normal text-subtle">(optional, shown in bold)</span>
        <textarea value={passage.instructions} onChange={setField("instructions")} rows={2} maxLength={MAX_PASSAGE_INSTRUCTIONS} className={FIELD} placeholder="Read the email and choose one word for each gap." />
      </label>
      <label className={LABEL}>
        Passage text <span className="font-normal text-subtle">(leave a blank line between paragraphs; leave empty for a plain part header such as &quot;Part 2 · Calculator&quot;)</span>
        <textarea value={passage.body} onChange={setField("body")} rows={8} maxLength={MAX_PASSAGE_BODY} className={FIELD} />
      </label>
      <label className="flex items-center gap-2 text-xs font-bold text-muted">
        <input type="checkbox" checked={passage.calculator === true} onChange={(e) => onChange(index, { ...passage, calculator: e.target.checked })} className="h-4 w-4 accent-[var(--dash-primary)]" />
        Calculator allowed in this part
      </label>
    </div>
  );
}

function QuestionEditor({ question, index, passages, onChange, onRemove, canRemove }) {
  function setField(field, value) {
    onChange(index, { ...question, [field]: value });
  }
  const isNumber = isNumberQuestion(question);
  function setType(nextNumber) {
    if (nextNumber === isNumber) return;
    onChange(index, nextNumber
      ? { ...question, type: NUMBER_TYPE, answer: "", answerDisplay: "", prefix: "", unit: "" }
      : { ...question, type: undefined, options: question.options?.length >= MIN_OPTIONS ? question.options : ["", ""], correctOptionIndex: 0 });
  }
  function setOption(optIndex, value) {
    const options = question.options.map((opt, i) => (i === optIndex ? value : opt));
    setField("options", options);
  }
  function addOption() {
    if (question.options.length >= MAX_OPTIONS) return;
    setField("options", [...question.options, ""]);
  }
  function removeOption(optIndex) {
    if (question.options.length <= MIN_OPTIONS) return;
    const options = question.options.filter((_, i) => i !== optIndex);
    const correctOptionIndex = question.correctOptionIndex >= options.length ? 0 : question.correctOptionIndex;
    onChange(index, { ...question, options, correctOptionIndex });
  }
  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle p-4">
      <div className="flex items-start justify-between gap-3">
        <label className={`${LABEL} flex-1`}>
          Question {index + 1}
          {question.html ? (
            <textarea value={question.text} onChange={(e) => setField("text", e.target.value)} required rows={3} maxLength={MAX_QUESTION_TEXT} className={`${FIELD} font-mono text-xs`} />
          ) : (
            <input value={question.text} onChange={(e) => setField("text", e.target.value)} required maxLength={MAX_QUESTION_TEXT} className={FIELD} placeholder="What is..." />
          )}
          {question.html && <span className="font-normal text-subtle">Imported text with simple formatting (&lt;p&gt;, &lt;b&gt;).</span>}
          {question.figure && <span className="font-normal text-subtle">Has an imported figure (chart, diagram or table), kept as it is.</span>}
        </label>
        {canRemove && (
          <button type="button" onClick={() => onRemove(index)} className="mt-6 rounded-lg p-1.5 text-muted hover:bg-active hover:text-primary" aria-label="Remove question">
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      <div className="flex gap-1 rounded-xl bg-page p-1 text-xs font-bold" role="group" aria-label="Answer type">
        {[[false, "Multiple choice"], [true, "Number answer"]].map(([value, label]) => (
          <button key={label} type="button" aria-pressed={isNumber === value} onClick={() => setType(value)} className={`flex-1 rounded-lg px-3 py-1.5 ${isNumber === value ? "bg-card text-ink shadow-sm" : "text-muted hover:text-ink"}`}>
            {label}
          </button>
        ))}
      </div>
      {isNumber ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={LABEL}>
            Correct answer
            <input type="number" step="any" required value={question.answer ?? ""} onChange={(e) => onChange(index, { ...question, answer: e.target.value, answerDisplay: e.target.value })} className={FIELD} placeholder="68.70" />
          </label>
          <label className={LABEL}>
            Before the box <span className="font-normal text-subtle">(e.g. $)</span>
            <input value={question.prefix || ""} onChange={(e) => setField("prefix", e.target.value)} maxLength={20} className={FIELD} />
          </label>
          <label className={LABEL}>
            Unit after the box <span className="font-normal text-subtle">(e.g. kg)</span>
            <input value={question.unit || ""} onChange={(e) => setField("unit", e.target.value)} maxLength={20} className={FIELD} />
          </label>
        </div>
      ) : (
      <div className="space-y-2">
        {question.options.map((option, optIndex) => (
          <div key={optIndex} className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setField("correctOptionIndex", optIndex)}
              aria-pressed={question.correctOptionIndex === optIndex}
              aria-label={`Mark option ${optIndex + 1} correct`}
              className={`shrink-0 rounded-full ${question.correctOptionIndex === optIndex ? "text-success" : "text-subtle hover:text-muted"}`}
            >
              {question.correctOptionIndex === optIndex ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
            </button>
            <input
              value={option}
              onChange={(e) => setOption(optIndex, e.target.value)}
              required
              maxLength={MAX_OPTION_TEXT}
              placeholder={`Option ${optIndex + 1}`}
              className={`${FIELD} flex-1 py-2`}
            />
            {question.options.length > MIN_OPTIONS && (
              <button type="button" onClick={() => removeOption(optIndex)} className="text-xs font-bold text-primary hover:underline">Remove</button>
            )}
          </div>
        ))}
        {question.options.length < MAX_OPTIONS && (
          <button type="button" onClick={addOption} className="text-xs font-bold text-info hover:underline">+ Add option</button>
        )}
      </div>
      )}
      <label className={LABEL}>
        Explanation <span className="font-normal text-subtle">(optional: shown with the result, after the student submits)</span>
        <textarea value={question.explanation || ""} onChange={(e) => setField("explanation", e.target.value)} rows={2} maxLength={MAX_EXPLANATION} className={FIELD} placeholder="Notes: 50 + 10 + 5 + 2 = $67…" />
      </label>
      <div className="flex flex-wrap gap-4">
        <label className={LABEL}>
          Points <span className="font-normal text-subtle">(default 1)</span>
          <input type="number" min="1" value={question.points || ""} onChange={(e) => setField("points", e.target.value)} className={`${FIELD} w-24`} />
        </label>
        {passages.length > 0 && (
          <label className={`${LABEL} min-w-0 flex-1`}>
            Reading passage
            <select value={question.passageId || ""} onChange={(e) => setField("passageId", e.target.value)} className={FIELD}>
              <option value="">No passage</option>
              {passages.map((p, i) => <option key={p.id} value={p.id}>{passageLabel(p, i)}</option>)}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

// Exported for the staff preview harness only; the dashboard renders it
// through TeacherExams below.
export function QuizForm({ initial, courses, saving, error, onCancel, onSubmit }) {
  const [form, setForm] = useState(initial);
  const [modules, setModules] = useState([]);
  useEffect(() => {
    if (!form.courseId) return undefined;
    return subscribeModules(form.courseId, setModules, () => setModules([]));
  }, [form.courseId]);
  // Derived instead of reset-in-effect: no course picked → no modules.
  const courseModules = form.courseId ? modules : [];
  function set(field) {
    return (e) => setForm((c) => ({ ...c, [field]: e.target.value }));
  }
  function setCourse(e) {
    const courseId = e.target.value;
    setForm((c) => ({ ...c, courseId, moduleId: "" }));
  }
  function setQuestion(index, next) {
    setForm((c) => ({ ...c, questions: c.questions.map((q, i) => (i === index ? next : q)) }));
  }
  function addQuestion() {
    setForm((c) => ({ ...c, questions: [...c.questions, blankQuestion()] }));
  }
  function removeQuestion(index) {
    setForm((c) => ({ ...c, questions: c.questions.filter((_, i) => i !== index) }));
  }
  const passages = form.passages || [];
  function setPassage(index, next) {
    setForm((c) => ({ ...c, passages: (c.passages || []).map((p, i) => (i === index ? next : p)) }));
  }
  function addPassage() {
    setForm((c) => ({ ...c, passages: [...(c.passages || []), blankPassage()] }));
  }
  // Questions that used the removed passage keep their text and answers; they
  // just stop showing a passage.
  function removePassage(index) {
    setForm((c) => {
      const removed = (c.passages || [])[index];
      return {
        ...c,
        passages: (c.passages || []).filter((_, i) => i !== index),
        questions: c.questions.map((q) => (removed && q.passageId === removed.id ? { ...q, passageId: "" } : q)),
      };
    });
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(form); }} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Course
          <select value={form.courseId} onChange={setCourse} required className={FIELD}>
            <option value="">Select a course</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </label>
        <label className={LABEL}>
          Exam title
          <input value={form.title} onChange={set("title")} required maxLength={160} className={FIELD} placeholder="Midterm Quiz" />
        </label>
        <label className={LABEL}>
          Module <span className="font-normal text-subtle">(optional — whole course if blank)</span>
          <select value={form.moduleId} onChange={set("moduleId")} disabled={!form.courseId} className={FIELD}>
            <option value="">Whole course</option>
            {courseModules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        Description <span className="font-normal text-subtle">(optional)</span>
        <textarea value={form.description} onChange={set("description")} rows={2} maxLength={1000} className={FIELD} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={LABEL}>
          Time limit (minutes) <span className="font-normal text-subtle">(optional — untimed if blank)</span>
          <input type="number" min="1" value={form.timeLimitMinutes} onChange={set("timeLimitMinutes")} className={FIELD} />
        </label>
        <label className={LABEL}>
          Attempts allowed
          <input type="number" min="1" value={form.maxAttempts} onChange={set("maxAttempts")} className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        Navigation <span className="font-normal text-subtle">(how students move through the exam)</span>
        <select value={form.lockMode || ""} onChange={set("lockMode")} className={FIELD}>
          <option value="">Free: all questions on one page, can go back and change answers</option>
          <option value="parts">Sequential by part: one part at a time, a finished part is locked</option>
          <option value="questions">Sequential by question: one question at a time, Next locks the answer</option>
        </select>
      </label>

      <div className="space-y-3">
        <p className="text-xs font-bold uppercase tracking-wider text-subtle">
          Reading passages <span className="font-normal normal-case tracking-normal">(optional: shown above the questions that use them)</span>
        </p>
        {passages.map((passage, index) => (
          <PassageEditor key={passage.id} passage={passage} index={index} onChange={setPassage} onRemove={removePassage} />
        ))}
        <button type="button" onClick={addPassage} className="flex items-center gap-1.5 rounded-xl border border-dashed border-border-subtle px-4 py-2.5 text-xs font-bold text-muted hover:border-primary hover:text-primary">
          <Plus className="h-4 w-4" /> Add reading passage
        </button>
      </div>

      <p className="text-xs font-bold uppercase tracking-wider text-subtle">Questions</p>
      <div className="space-y-3">
        {form.questions.map((question, index) => (
          <QuestionEditor key={index} question={question} index={index} passages={passages} onChange={setQuestion} onRemove={removeQuestion} canRemove={form.questions.length > 1} />
        ))}
      </div>
      <button type="button" onClick={addQuestion} className="flex items-center gap-1.5 rounded-xl border border-dashed border-border-subtle px-4 py-2.5 text-xs font-bold text-muted hover:border-primary hover:text-primary">
        <Plus className="h-4 w-4" /> Add question
      </button>

      {error && <p className="rounded-xl bg-active px-3 py-2 text-sm text-primary">{error}</p>}
      <div className="flex justify-end gap-3 pt-1">
        <button type="button" onClick={onCancel} disabled={saving} className="rounded-xl px-4 py-2.5 text-sm font-bold text-muted">Cancel</button>
        <button disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save exam"}</button>
      </div>
    </form>
  );
}

const attemptTime = (a) => a.submittedAt?.toMillis?.() || 0;

// Per-part score for the Results table ("24/26"), from the attempt's graded rows.
function partScores(quiz, attempt) {
  const parts = (quiz.passages || []).filter((p) => quiz.questions.some((q) => q.passageId === p.id));
  if (parts.length < 2) return [];
  const correct = new Set((attempt.perQuestion || []).filter((r) => r.correct).map((r) => r.questionId));
  return parts.map((p) => {
    const ids = quiz.questions.filter((q) => q.passageId === p.id).map((q) => q.id);
    return `${ids.filter((id) => correct.has(id)).length}/${ids.length}`;
  });
}

function ResultsPanel({ quiz, teacherId, isManager, onClose }) {
  const [attempts, setAttempts] = useState([]);
  const [viewing, setViewing] = useState(null);
  useEffect(() => {
    if (isManager) return subscribeQuizAttemptsForQuiz(quiz.id, setAttempts, () => {});
    return subscribeQuizAttemptsForTeacher(teacherId, quiz.id, setAttempts, () => {});
  }, [teacherId, quiz.id, isManager]);
  const rows = useMemo(() => [...attempts].sort((a, b) => attemptTime(b) - attemptTime(a)), [attempts]);
  const hasParts = rows.some((a) => partScores(quiz, a).length);
  return (
    <Dialog title={`Results — ${quiz.title}`} onClose={onClose} wide>
      {!rows.length ? (
        <p className="py-8 text-center text-sm text-muted">No submissions yet.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border-subtle">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-page text-[10px] uppercase tracking-wider text-subtle">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Attempt</th>
                <th className="p-3 text-right">Score</th>
                {hasParts && <th className="p-3 text-right">Parts</th>}
                <th className="p-3 text-right">Time</th>
                <th className="p-3"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-t border-border-subtle">
                  <td className="p-3">
                    {a.studentName ? <span className="font-semibold text-ink">{a.studentName}</span> : <span className="font-mono text-xs text-muted">{a.studentId}</span>}
                  </td>
                  <td className="p-3 text-muted">#{a.attemptNumber || 1}</td>
                  <td className="p-3 text-right"><b className="text-ink">{a.score}/{a.maxScore}</b> <span className="text-xs text-muted">{a.percentage}%</span></td>
                  {hasParts && <td className="p-3 text-right text-xs tabular-nums text-muted">{partScores(quiz, a).join(" · ") || "—"}</td>}
                  <td className="p-3 text-right text-xs text-muted">{a.timeUsedSeconds > 0 ? `${Math.max(1, Math.round(a.timeUsedSeconds / 60))} min` : "—"}</td>
                  <td className="p-3 text-right">
                    <button type="button" onClick={() => setViewing(a)} className="rounded-lg border border-border-subtle px-3 py-1.5 text-xs font-bold text-ink hover:bg-page">View answers</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewing && (
        <ResultView quiz={quiz} result={viewing} studentName={viewing.studentName || viewing.studentId} onClose={() => setViewing(null)} />
      )}
    </Dialog>
  );
}

export default function TeacherExams({ teacherId, isManager = false }) {
  const [courses, setCourses] = useState([]);
  // Lazy initializer seeds from prefetchManagerExams's cache (fired at
  // dashboard mount for Admin/Director — see lib/exam-data.js) so this
  // starts already populated when that warmup already delivered data; the
  // subscription below still runs as normal to keep it live.
  const [quizzes, setQuizzes] = useState(() => (isManager && getCachedManagerQuizzes()) || []);
  const [loading, setLoading] = useState(() => !(isManager && getCachedManagerQuizzes() !== null));
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [qrQuiz, setQrQuiz] = useState(null);
  const [editing, setEditing] = useState(null);
  const [viewingResults, setViewingResults] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const toast = useToast();
  const confirm = useConfirm();
  // Model Test | Assignment, each in Grid or List layout — both remembered
  // across a page Refresh.
  const [tab, setTab] = useSessionTab("model-test", "Model Test", MODEL_TEST_TABS);
  const [layout, setLayout] = useSessionTab("model-test-layout", "grid", ["grid", "list"]);
  const [createAssignmentSignal, setCreateAssignmentSignal] = useState(0);

  useEffect(() => {
    if (isManager) return subscribeCourses(setCourses, () => {});
    return subscribeTeacherCourses(teacherId, setCourses, () => {});
  }, [teacherId, isManager]);
  useEffect(() => {
    function onQuizzes(rows) {
      setQuizzes(rows);
      setLoading(false);
    }
    function onQuizzesError() {
      setLoading(false);
    }
    if (isManager) return subscribeAllQuizzes(onQuizzes, onQuizzesError);
    return subscribeTeacherQuizzes(teacherId, onQuizzes, onQuizzesError);
  }, [teacherId, isManager]);

  const courseMap = useMemo(() => new Map(courses.map((c) => [c.id, c.title])), [courses]);
  const sortedQuizzes = useMemo(() => [...quizzes].sort(compareQuizTitles), [quizzes]);

  function openCreate() {
    setError("");
    setCreating(true);
  }
  async function openEdit(quiz) {
    setError("");
    const key = await loadQuizAnswerKey(quiz.id);
    setEditing({
      id: quiz.id,
      ownerTeacherId: quiz.teacherId,
      courseId: quiz.courseId,
      moduleId: quiz.moduleId || "",
      title: quiz.title,
      description: quiz.description || "",
      timeLimitMinutes: quiz.timeLimitMinutes || "",
      maxAttempts: String(quiz.maxAttempts || 1),
      lockMode: quizLockMode(quiz),
      passages: quiz.passages || [],
      questions: quiz.questions.map((q) => ({
        ...q,
        points: key.points?.[q.id] || 1,
        explanation: key.explanations?.[q.id] || "",
        ...(isNumberQuestion(q)
          ? { answer: key.answers?.[q.id] ?? "", answerDisplay: key.answerDisplay?.[q.id] || "" }
          : { correctOptionIndex: key.answers?.[q.id] ?? 0 }),
      })),
    });
  }
  function close() {
    setCreating(false);
    setEditing(null);
  }

  async function submit(form) {
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...form,
        questions: form.questions.map((q) => (isNumberQuestion(q)
          ? { ...q, answer: Number(q.answer) }
          : { ...q, correctOptionIndex: Number(q.correctOptionIndex) })),
      };
      if (editing) await updateQuiz(editing.id, editing.ownerTeacherId || teacherId, payload);
      else await createQuiz(teacherId, payload);
      close();
      toast.success(editing ? "Exam updated." : "Exam created as a draft.");
    } catch (e) {
      setError(e.message || "Unable to save this exam.");
    } finally {
      setSaving(false);
    }
  }

  function togglePublish(quiz) {
    const next = quiz.status === "published" ? "draft" : "published";
    return confirm({
      title: next === "published" ? "Publish exam" : "Unpublish exam",
      message: next === "published"
        ? `Publish "${quiz.title}"? Enrolled students will immediately be able to take it.`
        : `Unpublish "${quiz.title}"? Students will no longer be able to start new attempts.`,
      tone: next === "published" ? "success" : "danger",
      confirmLabel: next === "published" ? "Publish" : "Unpublish",
      onConfirm: async () => { await setQuizStatus(quiz.id, next); toast.success(`Exam ${next}.`); },
    });
  }

  function remove(quiz) {
    return confirm({
      title: "Delete exam",
      message: `Delete "${quiz.title}"? This cannot be undone. Past student submissions are kept for records but the exam itself will be gone.`,
      tone: "danger",
      confirmLabel: "Delete",
      onConfirm: async () => { await deleteQuiz(quiz.id); toast.success("Exam deleted."); },
    });
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#f3aaaa] bg-[linear-gradient(120deg,#fff0f0_0%,#fff7f7_45%,#ffffff_100%)] p-4 text-ink shadow-sm md:p-5">
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-active p-2"><ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" /></div>
          <div>
            <h2 className="text-lg font-black sm:text-xl">Model Test</h2>
            <p className="mt-1 text-xs text-muted">
              {tab === "Assignment"
                ? "Set assignments for a class — students submit online, you grade and give feedback."
                : isManager
                  ? "Oversee every exam across the academy — students take them online, graded automatically."
                  : "Create exams for your courses — students take them online, graded automatically."}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {tab !== "Assignment" && (
            <button
              type="button"
              onClick={() => setImporting(true)}
              disabled={!courses.length}
              className="flex items-center gap-1.5 rounded-xl border border-border-subtle bg-card px-4 py-3 text-xs font-bold text-ink hover:bg-page disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" /> Import exams
            </button>
          )}
          <button
            type="button"
            onClick={tab === "Assignment" ? () => setCreateAssignmentSignal((n) => n + 1) : openCreate}
            disabled={!courses.length}
            className="flex items-center gap-1.5 rounded-xl bg-primary px-4 py-3 text-xs font-bold text-white disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {tab === "Assignment" ? "Create Assignment" : "Create Exam"}
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex gap-1 rounded-2xl border border-border-subtle bg-card p-1 shadow-sm">
          {MODEL_TEST_TABS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`rounded-xl px-4 py-2 text-xs font-bold ${tab === item ? "bg-primary text-white" : "text-muted hover:bg-active"}`}
            >
              {item}
            </button>
          ))}
        </nav>
        <LayoutToggle value={layout} onChange={setLayout} />
      </div>

      {!isManager && !courses.length && (
        <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm font-semibold text-warning">You have no assigned courses yet — exams and assignments must belong to one of your courses.</p>
      )}

      {tab === "Assignment" ? (
        <StaffAssignments teacherId={teacherId} isManager={isManager} courses={courses} layout={layout} createSignal={createAssignmentSignal} />
      ) : loading ? (
        <SkeletonGrid count={6} mediaHeight="h-0" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" />
      ) : !quizzes.length ? (
        <div className="rounded-3xl border border-dashed border-border-subtle bg-card py-16 text-center">
          <p className="font-bold text-ink">No exams yet.</p>
          <p className="mt-1 text-sm text-muted">Create your first exam to start testing students on a course.</p>
        </div>
      ) : layout === "list" ? (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-card shadow-sm">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-page text-[10px] font-black uppercase tracking-wider text-muted">
              <tr>{["Exam", "Training", "Questions", "Points", "Attempts", "Time", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3">{h}</th>)}</tr>
            </thead>
            <tbody>
              {sortedQuizzes.map((quiz) => (
                <tr key={quiz.id} className="border-t border-border-subtle">
                  <td className="px-4 py-3 font-bold text-ink">{quiz.title}</td>
                  <td className="px-4 py-3 text-xs text-muted">{courseMap.get(quiz.courseId) || "Unknown course"}</td>
                  <td className="px-4 py-3 text-xs text-muted">{quiz.questions?.length || 0}</td>
                  <td className="px-4 py-3 text-xs text-muted">{quiz.totalPoints || 0}</td>
                  <td className="px-4 py-3 text-xs text-muted">{quiz.maxAttempts || 1}</td>
                  <td className="px-4 py-3 text-xs text-muted">{quiz.timeLimitMinutes ? `${quiz.timeLimitMinutes} min` : "—"}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${quiz.status === "published" ? "bg-success-soft text-success" : "bg-page text-muted"}`}>{quiz.status}</span></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1 text-xs font-bold">
                      <button type="button" onClick={() => openEdit(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><Pencil className="h-3.5 w-3.5" /> Edit</button>
                      <button type="button" onClick={() => togglePublish(quiz)} className="rounded-lg px-2 py-1.5 text-info hover:bg-page">{quiz.status === "published" ? "Unpublish" : "Publish"}</button>
                      {quiz.status === "published" && (
                        <button type="button" onClick={() => setQrQuiz(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><QrCode className="h-3.5 w-3.5" /> QR</button>
                      )}
                      <button type="button" onClick={() => setViewingResults(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><Users className="h-3.5 w-3.5" /> Results</button>
                      <button type="button" onClick={() => remove(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-primary hover:bg-active"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {sortedQuizzes.map((quiz) => (
            <article key={quiz.id} className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-card p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1 space-y-2.5">
                  <div>
                    <div className="flex items-start gap-2">
                      <b className="min-w-0 flex-1 truncate text-ink">{quiz.title}</b>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${quiz.status === "published" ? "bg-success-soft text-success" : "bg-page text-muted"}`}>{quiz.status}</span>
                    </div>
                    <span className="text-xs text-muted">{courseMap.get(quiz.courseId) || "Unknown course"}</span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-subtle">
                    <span>{quiz.questions?.length || 0} questions</span>
                    <span>{quiz.totalPoints || 0} points</span>
                    <span>{quiz.maxAttempts || 1} attempt{quiz.maxAttempts === 1 ? "" : "s"}</span>
                    {quizLockMode(quiz) && <span>{quizLockMode(quiz) === "questions" ? "Next locks each answer" : "Parts locked in order"}</span>}
                    {quiz.timeLimitMinutes && <span>{quiz.timeLimitMinutes} min</span>}
                    {quiz.passages?.length > 0 && <span>{quiz.passages.length} passage{quiz.passages.length === 1 ? "" : "s"}</span>}
                  </div>
                </div>
                {quiz.status === "published" ? (
                  <ExamQrThumb url={examUrl(quiz.id)} title={quiz.title} onOpen={() => setQrQuiz(quiz)} />
                ) : (
                  <span className="grid h-[92px] w-[84px] shrink-0 place-items-center rounded-xl border border-dashed border-border-subtle px-2 text-center text-[10px] font-semibold leading-tight text-subtle">
                    <QrCode className="mx-auto h-5 w-5" aria-hidden="true" />
                    QR after publish
                  </span>
                )}
              </div>
              {quiz.status === "published" ? (
                <ExamLinkRow url={examUrl(quiz.id)} />
              ) : (
                <p className="text-[11px] text-subtle">Publish to get the student link and QR code.</p>
              )}
              <div className="mt-1 flex flex-wrap gap-2 border-t border-border-subtle pt-3 text-xs font-bold">
                <button type="button" onClick={() => openEdit(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><Pencil className="h-3.5 w-3.5" /> Edit</button>
                <button type="button" onClick={() => togglePublish(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-info hover:bg-page">{quiz.status === "published" ? "Unpublish" : "Publish"}</button>
                <button type="button" onClick={() => setViewingResults(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-muted hover:bg-page hover:text-ink"><Users className="h-3.5 w-3.5" /> Results</button>
                <button type="button" onClick={() => remove(quiz)} className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-primary hover:bg-active"><Trash2 className="h-3.5 w-3.5" /> Delete</button>
              </div>
            </article>
          ))}
        </div>
      )}

      {creating && (
        <Dialog title="Create exam" onClose={close} wide>
          <QuizForm initial={blankForm()} courses={courses} saving={saving} error={error} onCancel={close} onSubmit={submit} />
        </Dialog>
      )}
      {editing && (
        <Dialog title="Edit exam" onClose={close} wide>
          <QuizForm initial={editing} courses={courses} saving={saving} error={error} onCancel={close} onSubmit={submit} />
        </Dialog>
      )}
      {importing && (
        <Dialog title="Import exams" onClose={() => setImporting(false)} wide>
          <ImportExamsDialog
            courses={courses}
            onCancel={() => setImporting(false)}
            onImport={(exam) => createQuiz(teacherId, exam)}
            onDone={(count) => { setImporting(false); toast.success(`${count} exam${count === 1 ? "" : "s"} imported as drafts.`); }}
          />
        </Dialog>
      )}
      {viewingResults && <ResultsPanel quiz={viewingResults} teacherId={teacherId} isManager={isManager} onClose={() => setViewingResults(null)} />}
      {qrQuiz && (
        <JoinQrDialog
          onClose={() => setQrQuiz(null)}
          url={examUrl(qrQuiz.id)}
          heading={qrQuiz.title}
          caption="Scan with your phone camera to take this exam"
          label={`QR code for ${qrQuiz.title}`}
          fileName={`${qrQuiz.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "exam"}-qr.png`}
        />
      )}
    </div>
  );
}
