import { useEffect, useRef, useState } from "react";
import { Image as ImageIcon } from "lucide-react";
import EnrollmentManager from "./EnrollmentManager";
import PersonPicker from "../ui/PersonPicker";
import { stopEnterSubmit } from "../../lib/ui/keyboard";
import { subscribeActiveCertificateTemplates } from "../../lib/achievement-data";
import { coursePricing } from "../../lib/course-fees";

const statuses = ["Draft", "Upcoming", "Active", "Completed", "Archived"];
const levels = ["Beginner", "Intermediate", "Advanced"];
const enrollmentStatuses = ["Open", "Closed"];
const currencySymbols = { SGD: "S$" };
// Directors and Volunteers can also be instructors — tag them in the list.
const instructorLabel = (teacher) => {
  const name = teacher.displayName || teacher.email || teacher.id;
  return teacher.role && teacher.role !== "Teacher" ? `${name} (${teacher.role})` : name;
};
const PICKER_FIELD = "rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-primary";

// Thumbnails other trainings already use, so the same image can be picked
// again instead of uploaded again. Same-category ones come first and are
// marked "Suggested"; the rest newest first.
function recentThumbnails(courses, category) {
  const seen = new Set();
  const sameCategory = (course) => Boolean(category) && course.category === category;
  return courses
    .filter((course) => course.thumbnailUrl)
    .sort((a, b) => Number(sameCategory(b)) - Number(sameCategory(a)) || (b.updatedAt || "").localeCompare(a.updatedAt || ""))
    .filter((course) => !seen.has(course.thumbnailUrl) && seen.add(course.thumbnailUrl))
    .slice(0, 8)
    .map((course) => ({ url: course.thumbnailUrl, path: course.thumbnailPath || "", title: course.title, suggested: sameCategory(course) }));
}

// This is a long, multi-section form (Basic Info, Pricing, Schedule,
// Instructor, Classroom, Enrollment, Assessment, plus the nested Enrollment
// Manager). Without this, pressing Enter in any single field submits the
// whole form immediately with everything filled in so far and every later
// field left at its default/blank value — which is exactly how a training
// could end up saved with a title but empty Schedule/Classroom fields.
function Field({ label, ...props }) {
  return (
    <label className="grid gap-1 text-xs font-bold text-muted">
      {label}
      <input
        {...props}
        onKeyDown={stopEnterSubmit}
        className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-primary"
      />
    </label>
  );
}
function PriceField({ label, hint, value, onChange, currency, error }) {
  return (
    <label className="grid content-start gap-1 text-xs font-bold text-muted">
      {label}
      <span className="relative block">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-subtle">
          {currencySymbols[currency] || ""}
        </span>
        <input
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={value}
          onChange={onChange}
          onKeyDown={stopEnterSubmit}
          className={`w-full rounded-xl border px-3 py-2.5 pl-7 text-sm font-normal outline-none focus:ring-2 focus:ring-primary ${error ? "border-primary" : "border-border-subtle"}`}
        />
      </span>
      {error ? (
        <span className="text-[11px] font-semibold text-primary">{error}</span>
      ) : (
        hint && <span className="text-[11px] font-normal text-subtle">{hint}</span>
      )}
    </label>
  );
}
function Section({ title, children }) {
  return (
    <fieldset className="grid gap-3 rounded-2xl border border-border-subtle bg-card p-4 shadow-sm md:p-5">
      <legend className="px-1 text-xs font-black uppercase tracking-wider text-primary">{title}</legend>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function TrainingForm({
  course,
  teachers,
  categories = [],
  courses = [],
  saving,
  onCancel,
  onSubmit,
  thumbnailPreview,
  onThumbnailSelect,
  onThumbnailRemove,
  onThumbnailPick,
}) {
  const fileInputRef = useRef(null);
  // Course only ever references Achievement's own active template list —
  // read-only here, no template creation/editing from inside Training.
  const [certificateTemplates, setCertificateTemplates] = useState([]);
  useEffect(() => subscribeActiveCertificateTemplates(setCertificateTemplates, () => {}), []);
  const set = (key) => (event) => course.setForm({ ...course.form, [key]: event.target.value });
  const setChecked = (key) => (event) => course.setForm({ ...course.form, [key]: event.target.checked });
  const form = course.form;
  // 1 Primary + up to 3 Optional teachers. A teacher picked in one slot is
  // left out of the other slots' lists.
  const optionalSlots = form.assistantTeacherIds || ["", "", ""];
  const primaryOptions = teachers.filter((teacher) => !optionalSlots.includes(teacher.id));
  const optionalOptions = (index) =>
    teachers.filter((teacher) => teacher.id !== form.primaryTeacherId && !optionalSlots.some((id, i) => i !== index && id === teacher.id));
  const setOptional = (index) => (value) =>
    course.setForm({ ...course.form, assistantTeacherIds: optionalSlots.map((id, i) => (i === index ? value : id)) });
  const setValue = (key) => (value) => course.setForm({ ...course.form, [key]: value });
  // A training saved before the category list existed keeps its typed-in
  // category as an option, so editing it doesn't silently clear it.
  const categoryNames = categories.map((item) => item.name);
  const categoryOptions = form.category && !categoryNames.includes(form.category) ? [form.category, ...categoryNames] : categoryNames;
  const recent = recentThumbnails(courses, form.category);

  const priceNum = form.price === "" ? null : Number(form.price);
  const discountNum = form.discountAmount === "" || form.discountAmount === undefined ? null : Number(form.discountAmount);
  const priceError = priceNum !== null && priceNum < 0 ? "Price cannot be negative." : null;
  const discountError =
    discountNum !== null && discountNum < 0
      ? "Discount cannot be negative."
      : discountNum !== null && priceNum !== null && discountNum > priceNum
        ? "Discount cannot be more than the course price."
        : null;
  // The same formula the invoice uses (lib/course-fees.js), shown live so
  // the admin sees exactly what an enrolled student will be billed.
  const pricing = priceNum !== null && !priceError && !discountError ? coursePricing({ price: priceNum, discountAmount: discountNum ?? 0 }) : null;
  const money = (value) => `${currencySymbols[form.currency] || ""}${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Section title="Basic Information">
        <label className="grid gap-1 text-xs font-bold text-muted">
          Training ID
          <input
            disabled
            value={course.editing?.courseCode || "Auto-generated on save"}
            className="rounded-xl border border-border-subtle bg-page px-3 py-2.5 text-sm text-muted"
          />
        </label>
        <label className="grid gap-1 text-xs font-bold text-muted">
          Training Type
          <input disabled value="Offline" className="rounded-xl border border-border-subtle bg-page px-3 py-2.5 text-sm text-muted" />
        </label>
        <label className="col-span-full grid gap-1 text-xs font-bold text-muted">
          Course / Training Title
          <input value={form.title} onChange={set("title")} onKeyDown={stopEnterSubmit} maxLength={160} required className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-normal" />
        </label>
        <label className="col-span-full grid gap-1 text-xs font-bold text-muted">
          Description
          <textarea value={form.description} onChange={set("description")} maxLength={5000} rows={3} className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-normal" />
        </label>
        <label className="grid gap-1 text-xs font-bold text-muted">
          Category
          <select value={form.category} onChange={set("category")} className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm">
            <option value="">{categoryOptions.length ? "Select category" : "No categories yet — add them with Training Categories"}</option>
            {categoryOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold text-muted">
          Level
          <select value={form.level} onChange={set("level")} className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm">
            <option value="">Select level</option>
            {levels.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-bold text-muted">
          Status
          <select value={form.status} onChange={set("status")} className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm">
            {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <div className="col-span-full grid gap-2">
          <span className="text-xs font-bold text-muted">Thumbnail</span>
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-page">
            {thumbnailPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbnailPreview} alt="Training thumbnail preview" className="aspect-video w-full object-cover" />
            ) : (
              <div className="grid aspect-video w-full place-items-center gap-1 px-4 text-center">
                <ImageIcon className="h-8 w-8 text-subtle" aria-hidden="true" />
                <p className="text-sm font-bold text-ink">No thumbnail</p>
                <p className="text-xs text-muted">Upload a course thumbnail</p>
              </div>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(event) => onThumbnailSelect?.(event.target.files?.[0] || null)}
            className="hidden"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl border border-border-subtle px-3 py-2 text-xs font-bold text-ink transition hover:bg-active hover:text-primary"
            >
              {thumbnailPreview ? "Change Thumbnail" : "Upload Thumbnail"}
            </button>
            {thumbnailPreview && (
              <button
                type="button"
                onClick={() => onThumbnailRemove?.()}
                className="rounded-xl border border-border-subtle px-3 py-2 text-xs font-bold text-primary transition hover:bg-active"
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-[11px] text-subtle">Recommended: 1280 × 720px, JPG, PNG or WebP</p>
          {recent.length > 0 && (
            <div className="mt-1 grid gap-2">
              <span className="text-xs font-bold text-muted">Or reuse a recent thumbnail</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {recent.map((item) => {
                  const active = thumbnailPreview === item.url;
                  return (
                    <button
                      key={item.url}
                      type="button"
                      onClick={() => onThumbnailPick?.({ thumbnailUrl: item.url, thumbnailPath: item.path })}
                      aria-pressed={active}
                      title={item.title}
                      className={`relative overflow-hidden rounded-xl border-2 bg-page text-left transition ${active ? "border-primary" : "border-transparent hover:border-border-subtle"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={item.url} alt="" className="aspect-video w-full object-cover" />
                      {item.suggested && (
                        <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-white">Suggested</span>
                      )}
                      <span className="block truncate px-2 py-1 text-[11px] font-semibold text-muted">{item.title || "Training"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </Section>

      <Section title="Pricing">
        <PriceField label="Course Price" value={form.price} onChange={set("price")} currency={form.currency} error={priceError} />
        <PriceField
          label="Discount — amount off (optional)"
          hint="The S$ amount taken off the course price, not the price after discount."
          value={form.discountAmount ?? ""}
          onChange={set("discountAmount")}
          currency={form.currency}
          error={discountError}
        />
        {pricing && (
          <div className="col-span-full">
            {pricing.fee === 0 || pricing.finalFee === 0 ? (
              <p className="text-xs font-semibold text-success">This training is Free.</p>
            ) : (
              <p data-testid="student-pays" className="rounded-xl bg-page px-3 py-2 text-xs font-semibold text-ink">
                Course price {money(pricing.fee)}
                {pricing.discount > 0 && <span className="text-success"> − discount {money(pricing.discount)} ({pricing.percentOff}% off)</span>}
                {" = "}student pays <b>{money(pricing.finalFee)}</b>
              </p>
            )}
          </div>
        )}
      </Section>

      <Section title="Schedule">
        <Field label="Start Date" type="date" value={form.startDate} onChange={set("startDate")} />
        <Field label="End Date" type="date" value={form.endDate} onChange={set("endDate")} />
        <Field label="Start Time" type="time" value={form.startTime} onChange={set("startTime")} />
        <Field label="End Time" type="time" value={form.endTime} onChange={set("endTime")} />
        <Field label="Duration" value={form.duration} onChange={set("duration")} maxLength={60} placeholder="e.g. 8 weeks" />
        <Field label="Class Frequency" value={form.classFrequency} onChange={set("classFrequency")} maxLength={100} placeholder="e.g. Sat, Mon, Wed" />
        <Field label="Total Number of Classes" type="number" min="0" value={form.totalClasses} onChange={set("totalClasses")} />
      </Section>

      <Section title="Instructor">
        <div className="grid content-start gap-1 text-xs font-bold text-muted">
          Primary Teacher
          <PersonPicker
            people={primaryOptions}
            value={form.primaryTeacherId}
            onChange={setValue("primaryTeacherId")}
            getLabel={instructorLabel}
            placeholder="Type a name or email to search"
            noneLabel="Choose primary teacher"
            noMatchLabel="No teacher matches"
            ariaLabel="primary teacher"
            required
            className={PICKER_FIELD}
          />
        </div>
        {optionalSlots.map((id, index) => (
          <div key={index} className="grid content-start gap-1 text-xs font-bold text-muted">
            Optional Teacher {index + 1}
            <PersonPicker
              people={optionalOptions(index)}
              value={id}
              onChange={setOptional(index)}
              getLabel={instructorLabel}
              placeholder="Type a name or email to search"
              noneLabel="None"
              noMatchLabel="No teacher matches"
              ariaLabel={`optional teacher ${index + 1}`}
              className={PICKER_FIELD}
            />
          </div>
        ))}
        <p className="col-span-full text-[11px] text-subtle">
          Any of these teachers can run the class and take attendance.
        </p>
      </Section>

      <Section title="Physical Classroom">
        <Field label="Campus / Branch" value={form.campus} onChange={set("campus")} maxLength={160} />
        <Field label="Building" value={form.building} onChange={set("building")} maxLength={160} />
        <Field label="Room" value={form.room} onChange={set("room")} maxLength={160} />
        <Field label="Floor" value={form.floor} onChange={set("floor")} maxLength={60} />
        <Field label="Batch / Class Name" value={form.batchName} onChange={set("batchName")} maxLength={160} placeholder="e.g. Batch 12 - Evening" />
        <Field label="Maximum Students" type="number" min="0" value={form.maxStudents} onChange={set("maxStudents")} />
        <Field label="Seat Capacity" type="number" min="0" value={form.seatCapacity} onChange={set("seatCapacity")} />
      </Section>

      <Section title="Enrollment">
        <Field label="Enrollment Start Date" type="date" value={form.enrollmentStartDate} onChange={set("enrollmentStartDate")} />
        <Field label="Enrollment Deadline" type="date" value={form.enrollmentDeadline} onChange={set("enrollmentDeadline")} />
        <label className="grid gap-1 text-xs font-bold text-muted">
          Enrollment Status
          <select value={form.enrollmentStatus} onChange={set("enrollmentStatus")} className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm">
            {enrollmentStatuses.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        {course.editing && (
          <label className="grid gap-1 text-xs font-bold text-muted">
            Enrolled Students
            <input disabled value={course.editing.enrolled ?? 0} className="rounded-xl border border-border-subtle bg-page px-3 py-2.5 text-sm text-muted" />
          </label>
        )}
      </Section>

      {course.editing && (
        <Section title="Students / Enrollment Management">
          <div className="col-span-full">
            <EnrollmentManager
              mode="manage"
              courseId={course.editing.id}
              courseTitle={course.editing.title}
              courseCode={course.editing.courseCode || course.editing.id}
            />
          </div>
        </Section>
      )}

      <Section title="Assessment & Certificate">
        <Field label="Passing Score" type="number" min="0" max="100" value={form.passingScore} onChange={set("passingScore")} />
        <label className="flex items-center gap-2 text-xs font-bold text-muted">
          <input type="checkbox" checked={form.certificateEnabled} onChange={setChecked("certificateEnabled")} />
          Certificate Enabled
        </label>
        <Field label="Minimum Attendance % for Certificate" type="number" min="0" max="100" value={form.certificateMinAttendance} onChange={set("certificateMinAttendance")} disabled={!form.certificateEnabled} />
        <Field label="Minimum Passing Score for Certificate" type="number" min="0" max="100" value={form.certificateMinScore} onChange={set("certificateMinScore")} disabled={!form.certificateEnabled} />
        <label className="grid gap-1 text-xs font-bold text-muted">
          Certificate Template
          <select
            value={form.certificateTemplateId}
            onChange={set("certificateTemplateId")}
            disabled={!form.certificateEnabled}
            className="rounded-xl border border-border-subtle px-3 py-2.5 text-sm font-normal outline-none focus:ring-2 focus:ring-primary disabled:bg-page disabled:text-subtle"
          >
            <option value="">Choose an active template from Achievement</option>
            {certificateTemplates.map((template) => (
              <option key={template.id} value={template.id}>{template.name} ({template.templateCode})</option>
            ))}
          </select>
          {form.certificateEnabled && !form.certificateTemplateId && (
            <span className="text-[11px] font-semibold text-primary">Certificate is enabled — choose a template, or certificates will not be issued.</span>
          )}
          {form.certificateEnabled && !certificateTemplates.length && (
            <span className="text-[11px] font-semibold text-primary">No active templates yet — create one in Achievement → Templates first.</span>
          )}
        </label>
        <Field label="Certificate Code (e.g. FSWD-2026)" value={form.certificateCode} onChange={set("certificateCode")} disabled={!form.certificateEnabled} />
      </Section>

      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} disabled={saving} className="px-4 py-2 text-sm font-bold text-muted">
          Cancel
        </button>
        <button disabled={saving || Boolean(priceError) || Boolean(discountError)} className="rounded-xl bg-primary px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
          {saving ? "Saving..." : course.editing ? "Save changes" : "Create Training"}
        </button>
      </div>
    </form>
  );
}
