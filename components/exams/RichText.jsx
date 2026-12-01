"use client";

import { useMemo } from "react";

// Rich question content for Model Test: imported questions may carry simple
// HTML text ("html": true) and a figure (an SVG chart/diagram or a small
// table). Both are rebuilt through a strict allow-list before rendering:
// only basic text tags, tables and SVG shapes, only presentational
// attributes, only the figure classes styled in app/globals.css (.exam-rich),
// and a few safe inline style properties. Scripts, event handlers, links,
// images and anything else are dropped.

const ALLOWED_TAGS = new Set([
  "p", "b", "strong", "i", "em", "u", "br", "span", "div", "sub", "sup", "small",
  "table", "caption", "thead", "tbody", "tfoot", "tr", "th", "td",
  "svg", "g", "rect", "text", "tspan", "circle", "ellipse", "line", "polyline", "polygon", "path", "title",
]);
// Dropped together with everything inside them.
const DROP_WITH_CONTENT = new Set(["script", "style", "iframe", "object", "embed", "noscript", "template", "foreignobject"]);
const ALLOWED_ATTRS = new Set([
  "class", "role", "aria-label", "aria-hidden", "viewbox", "width", "height", "transform",
  "x", "y", "x1", "y1", "x2", "y2", "cx", "cy", "r", "rx", "ry", "d", "points", "dx", "dy",
  "fill", "stroke", "stroke-width", "stroke-opacity", "fill-opacity", "opacity", "stroke-dasharray",
  "stroke-linecap", "stroke-linejoin", "font-family", "font-size", "font-weight", "font-style",
  "text-anchor", "dominant-baseline", "colspan", "rowspan", "scope", "style", "xmlns",
]);
const ALLOWED_CLASSES = new Set(["pn", "ak", "tx", "mt", "s1", "s2", "s3", "s4", "row", "bg", "ln", "scroll", "tb", "ax", "l1", "l2"]);
const ALLOWED_STYLES = new Set(["font-size", "font-weight", "font-style", "margin-top", "margin-bottom", "caption-side", "text-align", "padding-bottom", "padding-top"]);
const UNSAFE_VALUE = /javascript:|url\s*\(|expression\s*\(|@import|[<>]/i;

function cleanStyle(value) {
  return value
    .split(";")
    .map((part) => part.split(":").map((s) => s.trim()))
    .filter(([prop, val]) => prop && val && ALLOWED_STYLES.has(prop.toLowerCase()) && !UNSAFE_VALUE.test(val))
    .map(([prop, val]) => `${prop.toLowerCase()}:${val}`)
    .join(";");
}

function cleanNode(node) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === 3) return; // text
    if (child.nodeType !== 1) {
      child.remove();
      return;
    }
    const tag = child.localName.toLowerCase();
    if (DROP_WITH_CONTENT.has(tag)) {
      child.remove();
      return;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      // Unknown wrapper: keep its (cleaned) contents, drop the tag.
      cleanNode(child);
      child.replaceWith(...child.childNodes);
      return;
    }
    [...child.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      let value = attr.value;
      if (!ALLOWED_ATTRS.has(name) || UNSAFE_VALUE.test(value)) {
        child.removeAttribute(attr.name);
        return;
      }
      if (name === "class") value = value.split(/\s+/).filter((c) => ALLOWED_CLASSES.has(c)).join(" ");
      if (name === "style") value = cleanStyle(value);
      if (value) child.setAttribute(attr.name, value);
      else child.removeAttribute(attr.name);
    });
    cleanNode(child);
  });
}

export function sanitizeExamHtml(html) {
  if (!html || typeof window === "undefined" || typeof DOMParser === "undefined") return "";
  const parsed = new DOMParser().parseFromString(`<!DOCTYPE html><body>${html}</body>`, "text/html");
  cleanNode(parsed.body);
  return parsed.body.innerHTML;
}

// `html` false → the text is shown as plain text (the default for questions
// typed in the builder).
export default function RichText({ text, html = false, as: Tag = "div", className = "" }) {
  const clean = useMemo(() => (html ? sanitizeExamHtml(text) : ""), [html, text]);
  if (!text) return null;
  if (!html) return <Tag className={`whitespace-pre-line ${className}`}>{text}</Tag>;
  return <Tag className={`exam-rich ${className}`} dangerouslySetInnerHTML={{ __html: clean }} />;
}

export function QuestionFigure({ figure, className = "" }) {
  const clean = useMemo(() => sanitizeExamHtml(figure), [figure]);
  if (!figure || !clean) return null;
  return <div className={`exam-rich exam-fig ${className}`} dangerouslySetInnerHTML={{ __html: clean }} />;
}
