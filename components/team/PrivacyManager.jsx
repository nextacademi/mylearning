"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { loadPrivacy, savePrivacy } from "../../lib/services/site-content-service";
import { PRIVACY_LIMITS } from "../../lib/privacy-policy";
import { useToast } from "../ui/Toast";
import { SkeletonList } from "../ui/Skeleton";

// Website → Privacy policy: edits the public /privacy page that the
// Google Play and App Store listings link to.
const input = "mt-1 w-full rounded-xl border border-border-subtle bg-card px-3 py-2.5 text-sm font-normal text-ink outline-none focus:ring-2 focus:ring-primary";

export default function PrivacyManager() {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    loadPrivacy()
      .then((data) => setForm(data.privacy))
      .catch((err) => setError(err.message || "Unable to load the privacy policy."));
  }, []);

  if (!form) return error ? <p className="rounded-xl bg-active p-4 text-sm text-primary">{error}</p> : <SkeletonList count={5} />;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const setSection = (i, key, value) => setForm((f) => ({ ...f, sections: f.sections.map((s, j) => (j === i ? { ...s, [key]: value } : s)) }));
  const move = (i, d) => setForm((f) => {
    const sections = [...f.sections];
    const t = i + d;
    if (t < 0 || t >= sections.length) return f;
    [sections[i], sections[t]] = [sections[t], sections[i]];
    return { ...f, sections };
  });

  async function save() {
    setSaving(true);
    setError("");
    try {
      const data = await savePrivacy(form);
      setForm(data.privacy);
      toast.success("Privacy policy saved.");
    } catch (err) {
      setError(err.message || "Unable to save the privacy policy.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border border-border-subtle bg-card p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-ink">Privacy Policy</h3>
          <p className="mt-1 max-w-2xl text-xs text-muted">Shown at nextacademy.sg/privacy. Google Play and the App Store link to this page. A blank line starts a new paragraph; lines starting with “- ” become bullet points.</p>
        </div>
        <a href="/privacy" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border-subtle px-3 py-2 text-xs font-bold text-ink hover:bg-page">
          <ExternalLink className="h-4 w-4" /> View page
        </a>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[2fr_1fr]">
        <label className="text-xs font-bold text-muted">Title<input value={form.title} onChange={set("title")} maxLength={PRIVACY_LIMITS.title} className={input} /></label>
        <label className="text-xs font-bold text-muted">Last updated<input value={form.updatedDate} onChange={set("updatedDate")} maxLength={PRIVACY_LIMITS.updatedDate} placeholder="15 December 2026" className={input} /></label>
      </div>

      <h3 className="mt-6 font-bold text-ink">Sections ({form.sections.length})</h3>
      <div className="mt-3 space-y-3">
        {form.sections.map((section, i) => (
          <div key={i} className="rounded-2xl border border-border-subtle bg-page p-4">
            <div className="flex items-center gap-2">
              <input value={section.heading} onChange={(e) => setSection(i, "heading", e.target.value)} maxLength={PRIVACY_LIMITS.heading} placeholder="Section heading" className={`${input} mt-0 font-bold`} />
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="rounded-lg p-2 text-muted hover:bg-card disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === form.sections.length - 1} aria-label="Move down" className="rounded-lg p-2 text-muted hover:bg-card disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={() => setForm((f) => ({ ...f, sections: f.sections.filter((_, j) => j !== i) }))} disabled={form.sections.length <= 1} aria-label="Delete section" className="rounded-lg p-2 text-primary hover:bg-active disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
            </div>
            <textarea value={section.body} onChange={(e) => setSection(i, "body", e.target.value)} maxLength={PRIVACY_LIMITS.body} rows={5} placeholder="Section text…" className={input} />
          </div>
        ))}
      </div>
      {form.sections.length < PRIVACY_LIMITS.sections && (
        <button type="button" onClick={() => setForm((f) => ({ ...f, sections: [...f.sections, { heading: "", body: "" }] }))} className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-dashed border-primary px-4 py-2.5 text-xs font-bold text-primary">
          <Plus className="h-4 w-4" /> Add section
        </button>
      )}

      {error && <p className="mt-3 rounded-xl bg-active p-3 text-xs text-primary">{error}</p>}
      <div className="mt-4 flex justify-end">
        <button type="button" onClick={save} disabled={saving} className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Saving…" : "Save Privacy Policy"}</button>
      </div>
    </section>
  );
}
