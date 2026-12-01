"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

// On-screen calculator for exam parts marked "calculator allowed". A small
// expression evaluator (no eval): + − × ÷, brackets, %, √ and x².

function tokenize(expr) {
  const tokens = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < expr.length && /[0-9.]/.test(expr[j])) j += 1;
      const num = expr.slice(i, j);
      if ((num.match(/\./g) || []).length > 1 || num === ".") throw new Error("bad number");
      tokens.push(Number(num));
      i = j;
    } else if ("+-*/()%r^".includes(ch)) {
      tokens.push(ch);
      i += 1;
    } else {
      throw new Error("bad token");
    }
  }
  return tokens;
}

export function evaluateExpression(expr) {
  const tokens = tokenize(expr);
  let pos = 0;
  const peek = () => tokens[pos];
  const take = () => tokens[pos++];
  const postfix = (value) => {
    let v = value;
    while (peek() === "^" || peek() === "%") v = take() === "^" ? v * v : v / 100;
    return v;
  };
  function primary() {
    const t = take();
    if (t === "-") return -primary();
    if (t === "+") return primary();
    if (t === "r") return Math.sqrt(primary());
    if (t === "(") {
      const v = sum();
      if (take() !== ")") throw new Error("missing )");
      return postfix(v);
    }
    if (typeof t === "number") return postfix(t);
    throw new Error("unexpected");
  }
  function product() {
    let v = primary();
    // "2(3)" and "2√9" multiply implicitly.
    while (peek() === "*" || peek() === "/" || peek() === "(" || peek() === "r" || typeof peek() === "number") {
      const op = peek() === "*" || peek() === "/" ? take() : "*";
      const r = primary();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function sum() {
    let v = product();
    while (peek() === "+" || peek() === "-") {
      const op = take();
      const r = product();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  const value = sum();
  if (pos < tokens.length || !Number.isFinite(value)) throw new Error("invalid");
  return Math.round(value * 1e10) / 1e10;
}

const pretty = (expr) => expr.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−").replace(/r/g, "√").replace(/\^/g, "²");

const KEYS = [
  ["C", "clear"], ["⌫", "back"], ["(", "("], [")", ")"],
  ["7", "7"], ["8", "8"], ["9", "9"], ["÷", "/"],
  ["4", "4"], ["5", "5"], ["6", "6"], ["×", "*"],
  ["1", "1"], ["2", "2"], ["3", "3"], ["−", "-"],
  ["0", "0"], [".", "."], ["√", "r"], ["+", "+"],
  ["x²", "^"], ["%", "%"], ["=", "="],
];
const OPERATORS = "+-*/()%r^";

export default function ExamCalculator({ onClose }) {
  const [expr, setExpr] = useState("");
  const [shown, setShown] = useState({ line: "", result: "0" });
  const [last, setLast] = useState(null);
  const panelRef = useRef(null);
  // Focus the panel, so Enter means "=" (not a click on the toggle button).
  useEffect(() => { panelRef.current?.focus(); }, []);

  function press(key) {
    if (key === "clear") {
      setExpr("");
      setLast(null);
      setShown({ line: "", result: "0" });
      return;
    }
    if (key === "=") {
      if (!expr) return;
      try {
        const value = evaluateExpression(expr);
        setShown({ line: `${pretty(expr)} =`, result: String(value) });
        setLast(value);
      } catch {
        setShown({ line: pretty(expr), result: "Error" });
        setLast(null);
      }
      setExpr("");
      return;
    }
    let next;
    if (key === "back") next = expr.slice(0, -1);
    else if (last !== null && expr === "" && "+-*/%^".includes(key)) next = String(last) + key;
    else next = expr + key;
    setLast(null);
    setExpr(next);
    setShown({ line: "", result: next ? pretty(next) : "0" });
  }

  // Keyboard input while the calculator is open, except when typing in a field.
  useEffect(() => {
    function onKey(e) {
      if (e.target?.closest?.("input, textarea, select")) return;
      if (e.target?.closest?.("button") && (e.key === "Enter" || e.key === " ")) return;
      const map = { Enter: "=", "=": "=", Backspace: "back", Escape: "clear", x: "*", "*": "*", "/": "/", "+": "+", "-": "-", ".": ".", "(": "(", ")": ")", "%": "%" };
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (map[e.key]) {
        e.preventDefault();
        press(map[e.key]);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-label="Calculator"
      className="fixed outline-none inset-x-3 bottom-20 z-[60] rounded-2xl bg-card shadow-2xl ring-1 ring-border-subtle sm:inset-x-auto sm:right-6 sm:top-20 sm:bottom-auto sm:w-72"
    >
      <div className="flex items-center justify-between rounded-t-2xl bg-ink px-3 py-1.5 text-card">
        <span className="text-sm font-semibold">Calculator</span>
        <button type="button" onClick={onClose} aria-label="Close calculator" className="grid h-8 w-8 place-items-center rounded-lg hover:bg-card/15">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="m-3 min-h-16 rounded-xl bg-page px-3 py-2 text-right ring-1 ring-border-subtle" aria-live="polite">
        <div className="min-h-4 break-all text-xs text-muted">{shown.line}</div>
        <div className="break-all text-2xl font-semibold tabular-nums text-ink">{shown.result}</div>
      </div>
      <div className="grid grid-cols-4 gap-1.5 px-3 pb-3">
        {KEYS.map(([label, key]) => (
          <button
            key={label}
            type="button"
            onClick={() => press(key)}
            aria-label={label === "⌫" ? "Delete" : label}
            className={`min-h-11 rounded-xl text-base transition-colors active:scale-95 ${key === "=" ? "col-span-2 bg-primary font-semibold text-white hover:bg-primary-hover" : OPERATORS.includes(key) || key === "clear" || key === "back" ? "bg-page font-semibold text-ink ring-1 ring-border-subtle hover:bg-active" : "bg-page text-ink ring-1 ring-border-subtle hover:bg-active"}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
