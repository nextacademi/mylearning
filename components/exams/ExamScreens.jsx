"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, Check, ChevronDown, Clock, X } from "lucide-react";
import { submitQuizAttempt } from "../../lib/exam-data";
import { cleanNumberInput, groupQuestionsByPassage, isAnswered, isNumberQuestion, quizLockMode } from "../../lib/exam-shared";
import { useConfirm } from "../ui/ConfirmDialog";
import PassageBlock from "./PassageBlock";
import ExamCalculator from "./ExamCalculator";
import RichText, { QuestionFigure } from "./RichText";

// Full-screen student exam + result screens for Model Test. Long tests
// (reading passages, numeracy parts, many questions) need a real workspace,
// not a small modal: sticky top bar (progress, part jump, timer), one
// reading column, and a sticky action bar.
//
// Parts: a quiz's passages double as its parts. A passage with no body is a
// plain part header (e.g. "Part 1 · No calculator"); `calculator: true` on it
// offers the on-screen calculator. `quiz.lockMode` (set per exam by staff,
// like an LMS "navigation method"): "" free, "parts" one part at a time,
// "questions" one question at a time where Next locks the answer.

const LETTERS = "ABCDEFGH";
const CARD = "rounded-2xl bg-card ring-1 ring-border-subtle shadow-[0_1px_2px_rgb(31_35_40/0.04),0_12px_32px_-18px_rgb(31_35_40/0.18)]";
const PASS_PERCENT = 60; // same pass mark the submit route records

// "A. sentence" options already carry their letter: show it once, in the badge.
function splitOption(option, index) {
  const letter = LETTERS[index] || String(index + 1);
  const match = /^([A-H])\.\s+([\s\S]*)$/.exec(option);
  return { letter, label: match && match[1] === letter ? match[2] : option };
}

function useCountdown(minutes, onExpire) {
  const [secondsLeft, setSecondsLeft] = useState(minutes ? minutes * 60 : null);
  useEffect(() => {
    if (!minutes) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((current) => {
        if (current <= 1) {
          clearInterval(timer);
          onExpire();
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minutes]);
  return secondsLeft;
}

function formatClock(seconds) {
  if (seconds == null) return "";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}

// Seconds since a Date.now() timestamp (null if not started), for "Time used".
function secondsSince(startMs) {
  return startMs ? Math.round((Date.now() - startMs) / 1000) : null;
}

function scrollToId(id) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}

const partName = (group) => `Part ${group.part}${group.passage?.title ? ` · ${group.passage.title}` : ""}`;
const hasPassageText = (passage) => Boolean(passage?.body?.trim());

function TopBar({ title, subtitle, onClose, closeLabel, right, children }) {
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  return (
    <header className="shrink-0 border-b border-border-subtle bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-muted transition-colors duration-200 hover:bg-page hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-95"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 ref={titleRef} tabIndex={-1} id="exam-screen-title" className="truncate text-[15px] font-semibold tracking-tight text-ink outline-none">{title}</h2>
          {subtitle && <p className="truncate text-xs tabular-nums text-muted">{subtitle}</p>}
        </div>
        {right}
      </div>
      {children}
    </header>
  );
}

// A part header without reading text ("Part 2 · Calculator").
function PartHeader({ group, id }) {
  const passage = group.passage;
  return (
    <div id={id} className="scroll-mt-4 border-b border-border-subtle pb-3">
      <h3 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-ink">
        {passage.calculator && <Calculator className="h-4 w-4 text-primary" aria-hidden="true" />}
        {partName(group)}
      </h3>
      {passage.instructions && <p className="mt-1 max-w-[65ch] text-pretty text-sm text-muted">{passage.instructions}</p>}
    </div>
  );
}

function QuestionText({ question, className = "" }) {
  return (
    <RichText
      text={question.text}
      html={question.html}
      className={`text-pretty break-words text-[15px] font-medium leading-snug text-ink ${className}`}
    />
  );
}

function NumberAnswer({ question, number, value, onChange }) {
  const inputId = `exam-answer-${question.id}`;
  return (
    <div className="sm:pl-10">
      <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-muted">Your answer</label>
      <div className="flex flex-wrap items-center gap-2">
        {question.prefix && <span className="text-base font-semibold text-ink">{question.prefix}</span>}
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value ?? ""}
          onChange={(e) => onChange(cleanNumberInput(e.target.value))}
          aria-describedby={`${inputId}-note`}
          aria-label={`Answer to question ${number}`}
          className="h-12 w-44 rounded-xl border border-border-subtle bg-page px-3 text-lg font-semibold tabular-nums text-ink outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
        {question.unit && <span className="text-base font-semibold text-ink">{question.unit}</span>}
      </div>
      <p id={`${inputId}-note`} className="mt-1.5 text-xs text-muted">Numbers only. You can type a decimal point (.) and a minus sign (-).</p>
    </div>
  );
}

function ChoiceAnswer({ question, chosen, onChange }) {
  return (
    <div className="grid gap-2 sm:pl-10">
      {question.options.map((option, optIndex) => {
        const checked = chosen === optIndex;
        const { letter, label } = splitOption(option, optIndex);
        return (
          <label
            key={optIndex}
            className={`group flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm transition-[background-color,border-color,box-shadow,transform] duration-200 active:scale-[0.995] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40 ${checked ? "border-primary bg-active text-ink shadow-[0_6px_18px_-12px_rgb(255_45_45/0.55)]" : "border-border-subtle text-ink hover:border-red-line hover:bg-page"}`}
          >
            <input type="radio" name={question.id} className="sr-only" checked={checked} onChange={() => onChange(optIndex)} />
            <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[11px] font-semibold transition-colors duration-200 ${checked ? "bg-primary text-white" : "bg-page text-muted ring-1 ring-border-subtle group-hover:text-ink"}`} aria-hidden="true">
              {letter}
            </span>
            <span className="min-w-0 break-words pt-0.5 leading-snug">{label}</span>
          </label>
        );
      })}
    </div>
  );
}

// `submitAttempt` is injectable only so the screen can be exercised with
// mocked grading; the dashboard always uses the real server-graded submit.
export function TakeExam({ quiz, onClose, onSubmitted, submitAttempt = submitQuizAttempt }) {
  const confirm = useConfirm();
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [partIndex, setPartIndex] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [partIntro, setPartIntro] = useState(false);
  const [calculatorOpen, setCalculatorOpen] = useState(false);
  const startedAt = useRef(0);
  const mainRef = useRef(null);
  useEffect(() => { startedAt.current = Date.now(); }, []);

  const groups = useMemo(() => groupQuestionsByPassage(quiz.questions, quiz.passages), [quiz.questions, quiz.passages]);
  const total = quiz.questions.length;
  const answeredCount = quiz.questions.filter((q) => isAnswered(q, answers[q.id])).length;
  const unanswered = total - answeredCount;
  const parts = groups.filter((g) => g.passage);
  const mode = quizLockMode(quiz);
  const byQuestion = mode === "questions";
  const locked = mode === "parts" && parts.length > 1;
  // One question at a time: the flat list, each with its group (part/passage).
  const flat = useMemo(() => groups.flatMap((group) => group.items.map((item) => ({ ...item, group }))), [groups]);
  const currentItem = byQuestion ? flat[Math.min(questionIndex, flat.length - 1)] : null;
  const lastQuestion = !byQuestion || questionIndex >= flat.length - 1;
  const currentPart = locked ? parts[Math.min(partIndex, parts.length - 1)] : byQuestion && currentItem?.group.part ? currentItem.group : null;
  const lastPart = !locked || partIndex >= parts.length - 1;
  // In order: only the current part (questions before the first part go with Part 1).
  const visibleGroups = locked ? groups.filter((g) => (g.part ? g.part === currentPart.part : partIndex === 0)) : groups;
  const visibleQuestions = visibleGroups.flatMap((g) => g.items.map(({ question }) => question));
  const partUnanswered = visibleQuestions.filter((q) => !isAnswered(q, answers[q.id])).length;
  const calculatorAllowed = locked || byQuestion
    ? Boolean(currentPart?.passage?.calculator) && !partIntro
    : parts.some((g) => g.passage.calculator);

  function setAnswer(questionId, value) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
  }

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError("");
    setCalculatorOpen(false);
    try {
      const elapsedSeconds = secondsSince(startedAt.current);
      // Blank number boxes ("", "-", ".") are not sent.
      const sent = Object.fromEntries(quiz.questions.filter((q) => isAnswered(q, answers[q.id])).map((q) => [q.id, answers[q.id]]));
      const result = await submitAttempt(quiz.id, sent, { elapsedSeconds });
      onSubmitted(result);
    } catch (e) {
      setError(e.message || "Unable to submit this exam.");
      setSubmitting(false);
    }
  }

  async function requestSubmit() {
    if (submitting) return;
    if (unanswered > 0) {
      const ok = await confirm({
        title: "Submit the exam?",
        message: `${unanswered} question${unanswered === 1 ? " is" : "s are"} still unanswered. An empty answer scores zero.`,
        tone: "neutral",
        confirmLabel: "Submit anyway",
      });
      if (!ok) return;
    }
    submit();
  }

  async function requestNextPart() {
    if (submitting || lastPart) return;
    const next = parts[partIndex + 1];
    const ok = await confirm({
      title: `Go to ${partName(next)}?`,
      message: `${partUnanswered ? `${partUnanswered} question${partUnanswered === 1 ? " in this part is" : "s in this part are"} still unanswered. ` : ""}After you move on you cannot come back to Part ${currentPart.part}. The timer keeps running.`,
      tone: "neutral",
      confirmLabel: `Start Part ${next.part}`,
    });
    if (!ok) return;
    setPartIndex((i) => i + 1);
    if (!next.passage.calculator) setCalculatorOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }

  // Next locks the answer; crossing into a new part shows its start page.
  function goNextQuestion() {
    if (submitting) return;
    if (lastQuestion) {
      requestSubmit();
      return;
    }
    const next = flat[questionIndex + 1];
    setQuestionIndex((i) => i + 1);
    if (next.group.part && next.group.part !== currentItem.group.part) setPartIntro(true);
    if (!next.group.passage?.calculator) setCalculatorOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }

  async function requestClose() {
    if (submitting) return;
    if (answeredCount > 0) {
      const ok = await confirm({
        title: "Leave this exam?",
        message: "Your answers are not submitted yet and will be lost. Leaving does not use an attempt.",
        tone: "danger",
        confirmLabel: "Leave",
      });
      if (!ok) return;
    }
    onClose();
  }

  function renderQuestion({ question, number }) {
    const value = answers[question.id];
    const done = isAnswered(question, value);
    return (
      <fieldset key={question.id} className={`${CARD} p-4 sm:p-5`}>
        <legend className="sr-only">Question {number}</legend>
        <div className="mb-3.5 flex items-start gap-3">
          <span className={`grid h-7 min-w-7 shrink-0 place-items-center rounded-lg px-1.5 text-xs font-semibold tabular-nums transition-colors duration-200 ${done ? "bg-primary text-white" : "bg-page text-muted ring-1 ring-border-subtle"}`}>
            {number}
          </span>
          <QuestionText question={question} className="min-w-0 flex-1 pt-0.5" />
        </div>
        {question.figure && <QuestionFigure figure={question.figure} className="mb-4 sm:pl-10" />}
        {isNumberQuestion(question)
          ? <NumberAnswer question={question} number={number} value={value} onChange={(v) => setAnswer(question.id, v)} />
          : <ChoiceAnswer question={question} chosen={value} onChange={(v) => setAnswer(question.id, v)} />}
      </fieldset>
    );
  }

  const secondsLeft = useCountdown(quiz.timeLimitMinutes, () => submit());
  const low = secondsLeft != null && secondsLeft < 300;
  const critical = secondsLeft != null && secondsLeft < 60;
  const progress = total ? Math.round((answeredCount / total) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-page font-sans" role="dialog" aria-modal="true" aria-labelledby="exam-screen-title">
      <TopBar
        title={quiz.title}
        subtitle={byQuestion
          ? `${currentPart ? `${partName(currentPart)} · ` : ""}Question ${currentItem.number} of ${total}`
          : locked
          ? `${partName(currentPart)} · ${answeredCount} of ${total} answered`
          : `${answeredCount} of ${total} answered · ${quiz.totalPoints} points`}
        onClose={requestClose}
        closeLabel="Leave exam"
        right={(
          <div className="flex shrink-0 items-center gap-2">
            {calculatorAllowed && (
              <button
                type="button"
                onClick={() => setCalculatorOpen((open) => !open)}
                aria-pressed={calculatorOpen}
                aria-label="Calculator"
                className={`grid h-9 w-9 place-items-center rounded-xl ring-1 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${calculatorOpen ? "bg-active text-primary ring-red-line" : "bg-page text-ink ring-border-subtle hover:text-primary"}`}
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
            {quiz.timeLimitMinutes ? (
              <span
                role="timer"
                aria-label={`Time left ${formatClock(secondsLeft)}`}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold tabular-nums ring-1 transition-colors duration-300 ${low ? "bg-active text-primary ring-red-line" : "bg-page text-ink ring-border-subtle"}`}
              >
                <Clock className={`h-4 w-4 ${critical ? "motion-safe:animate-pulse" : ""}`} aria-hidden="true" />
                {formatClock(secondsLeft)}
              </span>
            ) : null}
          </div>
        )}
      >
        <div className="h-1 bg-border-subtle/60" aria-hidden="true">
          <div className="h-full origin-left bg-primary transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress / 100})` }} />
        </div>
        {parts.length > 1 && (
          <nav aria-label="Parts" className="mx-auto flex max-w-3xl gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6">
            {parts.map((group, index) => {
              const done = group.items.filter(({ question }) => isAnswered(question, answers[question.id])).length;
              const complete = done === group.items.length;
              const activePart = byQuestion ? currentPart?.part : partIndex + 1;
              const state = locked || byQuestion ? (group.part < activePart ? "past" : group.part === activePart ? "current" : "next") : null;
              const chip = `flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors duration-200`;
              if (locked || byQuestion) {
                return (
                  <span key={group.passage.id} aria-current={state === "current" ? "step" : undefined} className={`${chip} ${state === "current" ? "bg-ink text-card" : state === "past" ? "bg-success-soft text-success" : "bg-page text-subtle"}`}>
                    {state === "past" && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    Part {group.part}
                    {state !== "next" && <span className="tabular-nums opacity-70">{done}/{group.items.length}</span>}
                  </span>
                );
              }
              return (
                <button
                  key={group.passage.id}
                  type="button"
                  onClick={() => scrollToId(`exam-part-${group.part}`)}
                  className={`${chip} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.97] ${complete ? "bg-success-soft text-success" : "bg-page text-muted hover:text-ink"}`}
                >
                  {complete && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                  Part {group.part}
                  <span className="tabular-nums opacity-70">{done}/{group.items.length}</span>
                </button>
              );
            })}
          </nav>
        )}
      </TopBar>

      <main ref={mainRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-3xl space-y-8 px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
          {byQuestion ? (
            partIntro ? (
              <section className={`${CARD} space-y-3 p-6 sm:p-8`} aria-live="polite">
                <p className="text-sm text-muted">You have finished Part {currentItem.group.part - 1}.</p>
                <h3 className="text-2xl font-semibold tracking-tight text-ink">{partName(currentItem.group)}</h3>
                {currentItem.group.passage?.instructions && <p className="max-w-[65ch] text-pretty text-[15px] leading-relaxed text-ink">{currentItem.group.passage.instructions}</p>}
                <p className="text-sm text-muted">Your timer keeps running.</p>
                <button type="button" onClick={() => setPartIntro(false)} className="mt-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">
                  Start Part {currentItem.group.part}
                </button>
              </section>
            ) : (
              <section className="space-y-4">
                {questionIndex === 0 && quiz.description && <p className="max-w-[65ch] whitespace-pre-line text-pretty text-sm leading-relaxed text-muted">{quiz.description}</p>}
                {currentItem.group.passage && hasPassageText(currentItem.group.passage) && (
                  <PassageBlock passage={currentItem.group.passage} part={currentItem.group.part} partCount={currentItem.group.partCount} collapsible={currentItem !== flat.find((f) => f.group === currentItem.group)} />
                )}
                {renderQuestion(currentItem)}
                <p className="border-t border-dashed border-border-subtle pt-3 text-xs text-muted">
                  When you press <b className="text-ink">{lastQuestion ? "Finish" : "Next"}</b>, this answer is saved and you cannot come back to it.
                </p>
              </section>
            )
          ) : <>
          {quiz.description && partIndex === 0 && <p className="max-w-[65ch] whitespace-pre-line text-pretty text-sm leading-relaxed text-muted">{quiz.description}</p>}
          {visibleGroups.map((group, groupIndex) => (
            <section key={group.passage?.id || `group-${groupIndex}`} id={group.part && hasPassageText(group.passage) ? `exam-part-${group.part}` : undefined} className="scroll-mt-4 space-y-4">
              {group.passage && (hasPassageText(group.passage)
                ? <PassageBlock passage={group.passage} part={group.part} partCount={group.partCount} />
                : <PartHeader group={group} id={`exam-part-${group.part}`} />)}
              {group.items.map(renderQuestion)}
            </section>
          ))}
          </>}
        </div>
      </main>

      {calculatorOpen && calculatorAllowed && <ExamCalculator onClose={() => setCalculatorOpen(false)} />}

      <footer className="shrink-0 border-t border-border-subtle bg-card">
        {error && <p className="mx-auto max-w-3xl px-4 pt-3 text-sm font-medium text-primary sm:px-6" role="alert">{error}</p>}
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:px-6">
          <p className="min-w-0 flex-1 text-xs text-muted" aria-live="polite">
            {byQuestion ? <span className="tabular-nums">{answeredCount} of {total} answered</span> : (locked ? partUnanswered : unanswered)
              ? <><b className="font-semibold tabular-nums text-ink">{locked ? partUnanswered : unanswered}</b> unanswered{locked ? " in this part" : ""}</>
              : <span className="font-semibold text-success">{locked ? "Every question in this part answered" : "All questions answered"}</span>}
          </p>
          <button type="button" onClick={requestClose} disabled={submitting} className="hidden rounded-xl px-4 py-2.5 text-sm font-semibold text-muted transition-colors hover:text-ink sm:block">
            Leave
          </button>
          <button
            type="button"
            onClick={byQuestion ? goNextQuestion : lastPart ? requestSubmit : requestNextPart}
            disabled={submitting || (byQuestion && partIntro)}
            hidden={byQuestion && partIntro}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgb(255_45_45/0.7)] transition-[background-color,transform] duration-200 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? "Submitting…" : byQuestion ? (lastQuestion ? "Finish" : "Next →") : lastPart ? "Submit exam" : `Next: Part ${parts[partIndex + 1].part} →`}
          </button>
        </div>
      </footer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Result screen (student after submitting, and staff viewing one student's
// attempt): score, time used, per-part boxes, then every question with the
// student's answer (✓/✗), the correct answer and the worked explanation.
// ---------------------------------------------------------------------------

function answerText(question, detail) {
  if (isNumberQuestion(question)) {
    if (detail?.response == null || detail.response === "") return null;
    return `${question.prefix || ""}${detail.response}${question.unit ? ` ${question.unit}` : ""}`;
  }
  const index = detail?.selectedOptionIndex;
  if (index == null || !question.options?.[index]) return null;
  const { letter, label } = splitOption(question.options[index], index);
  return `${letter}. ${label}`;
}

function correctText(question, detail) {
  if (isNumberQuestion(question)) {
    if (detail?.correctAnswer == null || detail.correctAnswer === "") return "—";
    return `${question.prefix || ""}${detail.correctAnswer}${question.unit ? ` ${question.unit}` : ""}`;
  }
  const index = detail?.correctOptionIndex;
  if (index == null || !question.options?.[index]) return "—";
  const { letter, label } = splitOption(question.options[index], index);
  return `${letter}. ${label}`;
}

function timeUsedText(seconds) {
  if (!(seconds > 0)) return "";
  if (seconds < 60) return "Time used: less than a minute.";
  return `Time used: about ${Math.round(seconds / 60)} min.`;
}

function ResultQuestion({ question, number, detail }) {
  const given = answerText(question, detail);
  const correct = Boolean(detail?.correct);
  return (
    <article className={`${CARD} p-4 sm:p-5`} aria-label={`Question ${number}, ${correct ? "correct" : given ? "wrong" : "not answered"}`}>
      <p className="text-sm font-bold text-ink">Q{number}</p>
      <p className={`mt-1.5 break-words text-[15px] font-semibold ${correct ? "text-success" : "text-primary"}`}>
        {given ? `${given} ${correct ? "✓" : "✗"}` : "— (blank) ✗"}
      </p>
      <p className="mt-1 break-words text-[15px] font-bold text-ink">
        <span className="sr-only">Correct answer: </span>{correctText(question, detail)}
      </p>
      {detail?.explanation && (
        <RichText text={detail.explanation} html className="mt-2 max-w-[70ch] text-pretty break-words text-[15px] leading-relaxed text-ink/85" />
      )}
      <details className="group mt-3">
        <summary className="inline-flex cursor-pointer list-none items-center gap-1 rounded-lg text-xs font-semibold text-muted transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 [&::-webkit-details-marker]:hidden">
          <ChevronDown className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
          <span className="group-open:hidden">Show question</span>
          <span className="hidden group-open:inline">Hide question</span>
        </summary>
        <div className="mt-3 space-y-3 rounded-xl bg-page p-3 sm:p-4">
          <QuestionText question={question} />
          {question.figure && <QuestionFigure figure={question.figure} />}
          {!isNumberQuestion(question) && (
            <div className="grid gap-1.5">
              {question.options.map((option, optIndex) => {
                const isCorrect = optIndex === detail?.correctOptionIndex;
                const isSelected = optIndex === detail?.selectedOptionIndex;
                const { letter, label } = splitOption(option, optIndex);
                return (
                  <div
                    key={optIndex}
                    className={`flex items-start gap-3 rounded-xl px-3 py-2 text-sm ${isCorrect ? "bg-success-soft text-ink ring-1 ring-success/40" : isSelected ? "bg-active text-ink ring-1 ring-red-line" : "text-muted"}`}
                  >
                    <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-[11px] font-semibold ${isCorrect ? "bg-success text-white" : isSelected ? "bg-primary text-white" : "bg-card ring-1 ring-border-subtle"}`} aria-hidden="true">
                      {letter}
                    </span>
                    <span className="min-w-0 flex-1 break-words pt-0.5 leading-snug">{label}</span>
                    {(isCorrect || isSelected) && (
                      <span className={`shrink-0 pt-0.5 text-[11px] font-semibold ${isCorrect ? "text-success" : "text-primary"}`}>
                        {isCorrect && isSelected ? "Your answer ✓" : isCorrect ? "Correct answer" : "Your answer"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </details>
    </article>
  );
}

// `studentName` overrides the name saved on the attempt (staff view).
export function ResultView({ quiz, result, onClose, studentName }) {
  const [mistakesOnly, setMistakesOnly] = useState(false);
  const groups = useMemo(() => groupQuestionsByPassage(quiz.questions, quiz.passages), [quiz.questions, quiz.passages]);
  const details = useMemo(() => new Map((result.perQuestion || []).map((p) => [p.questionId, p])), [result.perQuestion]);
  const name = studentName || result.studentName || "";
  const total = quiz.questions.length;
  const correctCount = quiz.questions.filter((q) => details.get(q.id)?.correct).length;
  const passed = (result.percentage || 0) >= PASS_PERCENT;
  const parts = groups.filter((g) => g.passage);
  const timeUsed = timeUsedText(result.timeUsedSeconds);
  const shown = groups
    .map((g) => ({ ...g, items: mistakesOnly ? g.items.filter(({ question }) => !details.get(question.id)?.correct) : g.items }))
    .filter((g) => g.items.length);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-page font-sans" role="dialog" aria-modal="true" aria-labelledby="exam-screen-title">
      <TopBar title={quiz.title} subtitle={name ? `Result · ${name}` : "Result"} onClose={onClose} closeLabel="Close result" />

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto max-w-3xl space-y-8 px-4 pb-10 pt-6 sm:px-6 sm:pt-8">
          <section className={`${CARD} p-5 sm:p-7`} aria-label="Score">
            <p className="text-sm text-ink/80">{quiz.title} · Results{name ? ` · ${name}` : ""}</p>
            <h3 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Your score</h3>
            <p className="mt-4 text-6xl font-bold tabular-nums leading-none tracking-tight text-ink">
              {result.score}<span className="text-2xl font-semibold text-muted"> / {result.maxScore}</span>
            </p>
            {timeUsed && <p className="mt-3 text-base text-muted">{timeUsed}</p>}

            <div className={`mt-5 grid gap-2 ${parts.length === 2 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3"} ${parts.length > 2 ? "md:grid-cols-6" : ""}`}>
              <div className="rounded-xl px-2 py-3 text-center ring-1 ring-border-subtle">
                <span className="block text-xl font-bold tabular-nums text-ink sm:text-2xl">{result.score}/{result.maxScore}</span>
                <span className="mt-1 block text-xs text-muted">Total</span>
              </div>
              {parts.map((group) => {
                const right = group.items.filter(({ question }) => details.get(question.id)?.correct).length;
                return (
                  <button
                    key={group.passage.id}
                    type="button"
                    onClick={() => { setMistakesOnly(false); requestAnimationFrame(() => scrollToId(`result-part-${group.part}`)); }}
                    className="rounded-xl px-2 py-3 text-center ring-1 ring-border-subtle transition-colors duration-200 hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                  >
                    <span className="block text-xl font-bold tabular-nums text-ink sm:text-2xl">{right}/{group.items.length}</span>
                    <span className="mt-1 block text-xs text-muted">{partName(group)}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-muted">
              {correctCount} of {total} correct ·{" "}
              <span className={`font-semibold ${passed ? "text-success" : "text-primary"}`}>{passed ? `above the ${PASS_PERCENT}% pass mark` : `below the ${PASS_PERCENT}% pass mark`}</span>
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold tracking-tight text-ink">Answers</h3>
            <div className="flex rounded-xl bg-card p-1 ring-1 ring-border-subtle" role="group" aria-label="Show">
              {[[false, "All questions"], [true, `Mistakes only (${total - correctCount})`]].map(([value, text]) => (
                <button
                  key={String(value)}
                  type="button"
                  aria-pressed={mistakesOnly === value}
                  onClick={() => setMistakesOnly(value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ${mistakesOnly === value ? "bg-ink text-card" : "text-muted hover:text-ink"}`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          {!shown.length && (
            <p className={`${CARD} px-5 py-10 text-center text-sm font-medium text-success`}>No mistakes. Every answer is correct.</p>
          )}

          {shown.map((group, groupIndex) => (
            <section key={group.passage?.id || `group-${groupIndex}`} id={group.part ? `result-part-${group.part}` : undefined} className="scroll-mt-4 space-y-3">
              {group.passage && (hasPassageText(group.passage)
                ? <PassageBlock passage={group.passage} part={group.part} partCount={group.partCount} collapsible />
                : <h3 className="pt-2 text-2xl font-semibold tracking-tight text-ink">Part {group.part}</h3>)}
              {group.items.map(({ question, number }) => (
                <ResultQuestion key={question.id} question={question} number={number} detail={details.get(question.id)} />
              ))}
            </section>
          ))}
        </div>
      </main>

      <footer className="shrink-0 border-t border-border-subtle bg-card">
        <div className="mx-auto flex max-w-3xl justify-end px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-ink px-5 py-2.5 text-sm font-semibold text-card transition-[opacity,transform] duration-200 hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            Done
          </button>
        </div>
      </footer>
    </div>
  );
}
