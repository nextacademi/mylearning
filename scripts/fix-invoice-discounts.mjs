// One-off correction for course-fee invoices whose discount and total were
// swapped (INV-2026-00228: S$298 fee showed "Discount S$248, Total S$50"
// when the discount was S$50 and the student owes S$248).
//
// Cause: a training's "Discount Price" was entered as the price after
// discount (298 → 248), but enrollment copied it into the invoice as the
// discount amount, so total = 298 − 248 = 50. Some trainings were later
// re-entered as the amount off (50), which is why editing the training did
// not fix anything: each invoice keeps the fee and discount it was enrolled
// at. See lib/course-fees.js.
//
// Dry run (default) writes nothing and lists every change, before → after:
//   node --env-file=.env.local scripts/fix-invoice-discounts.mjs --report <file.md>
// Apply (only after the dry-run list is approved). Saves the old values to
// the backup file first:
//   node --env-file=.env.local scripts/fix-invoice-discounts.mjs --apply --backup <file.json> --report <file.md>
// Items marked "needs a decision" are never changed by --apply.

import { writeFileSync } from "node:fs";
import { cert, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import { batchLabel, coursePricing, invoiceTotals, legacyDiscount, roundMoney } from "../lib/course-fees.js";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const APPLY = flag("--apply");
const reportPath = option("--report");
const backupPath = option("--backup");
if (APPLY && !backupPath) {
  console.error("--apply needs --backup <file.json> so the old values are kept.");
  process.exit(1);
}

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");
if (!projectId || !clientEmail || !privateKey) {
  console.error("Firebase Admin credentials are missing. Run with: node --env-file=.env.local …");
  process.exit(1);
}
initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore();

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const money = (value) => `S$${roundMoney(value).toFixed(2)}`;
const same = (left, right) => Math.abs(roundMoney(left) - roundMoney(right)) < 0.005;
// Both readings of a legacy value land within 10% of the price of each
// other (195 with 95: S$95 off or S$100 off?). Only a person can say.
const ambiguous = (fee, value) => fee > 0 && value > 0 && value < fee && Math.abs(2 * value - fee) <= 0.1 * fee;
const isoDay = (value) => (value?.toDate ? value.toDate().toISOString().slice(0, 10) : "");

const [coursesSnap, enrollmentsSnap, invoicesSnap] = await Promise.all([
  db.collection("courses").get(),
  db.collection("enrollments").get(),
  db.collection("invoices").get(),
]);
const courses = new Map(coursesSnap.docs.map((doc) => [doc.id, doc.data()]));
const studentIds = [...new Set(enrollmentsSnap.docs.map((doc) => doc.data().studentId).concat(invoicesSnap.docs.map((doc) => doc.data().studentId)).filter(Boolean))];
const studentSnaps = studentIds.length ? await db.getAll(...studentIds.map((id) => db.collection("users").doc(id))) : [];
const students = new Map(studentSnaps.filter((snap) => snap.exists).map((snap) => [snap.id, snap.data()]));
const studentName = (id) => students.get(id)?.displayName || students.get(id)?.email || id || "—";

// ---------------------------------------------------------------- trainings
const courseChanges = [];
const courseDecisions = [];
for (const [id, course] of courses) {
  if (isNumber(course.discountAmount)) continue;
  if (course.discountPrice === null || course.discountPrice === undefined || course.discountPrice === "") continue;
  const fee = roundMoney(course.price);
  const value = roundMoney(course.discountPrice);
  const pricing = coursePricing(course);
  const row = {
    id,
    title: course.title || "Untitled training",
    status: course.status || "",
    fee,
    discountPrice: value,
    shownOnCard: `pays ${money(value)}`,
    discount: pricing.discount,
    finalFee: pricing.finalFee,
  };
  if (ambiguous(fee, value)) {
    courseDecisions.push({ ...row, why: `${money(value)} could be the amount off (pays ${money(fee - value)}) or the price after discount (pays ${money(value)})` });
  } else {
    courseChanges.push(row);
  }
}

// -------------------------------------------------------- enrollment invoices
const enrollmentChanges = [];
const enrollmentDecisions = [];
for (const doc of enrollmentsSnap.docs) {
  const item = doc.data();
  if (!isNumber(item.trainingFee)) continue;
  const fee = roundMoney(item.trainingFee);
  const recorded = Math.max(0, roundMoney(item.discount));
  const paid = Math.max(0, roundMoney(item.totalPaid));
  const course = courses.get(item.courseId) || {};
  const base = {
    id: doc.id,
    invoiceNumber: item.invoiceNumber || "(no number)",
    student: studentName(item.studentId),
    training: course.title || item.courseId,
    batch: batchLabel(course) || "—",
    fee,
    enrolled: isoDay(item.enrolledAt),
    withdrawn: item.status === "withdrawn",
    before: {
      discount: recorded,
      finalFee: roundMoney(item.finalFee),
      totalPaid: paid,
      dueAmount: roundMoney(item.dueAmount),
      paymentStatus: item.paymentStatus || "",
    },
  };
  if (recorded > 0 && recorded >= fee && fee > 0) {
    enrollmentDecisions.push({ ...base, why: `discount ${money(recorded)} equals the whole fee: free, or no discount at all?` });
    continue;
  }
  if (ambiguous(fee, recorded)) {
    enrollmentDecisions.push({ ...base, why: `${money(recorded)} could be the amount off or the price after discount` });
    continue;
  }
  const discount = legacyDiscount(fee, recorded);
  const after = invoiceTotals({ fee, discount, paid });
  if (paid > after.total) {
    enrollmentDecisions.push({ ...base, why: `paid ${money(paid)} is more than the corrected total ${money(after.total)}` });
    continue;
  }
  const changed =
    !same(base.before.discount, after.discount) ||
    !same(base.before.finalFee, after.total) ||
    !same(base.before.dueAmount, after.due) ||
    // Only a computed status that is now wrong; a hand-set one ("n/a" on a
    // free place) is left alone.
    (["Paid", "Partial", "Unpaid"].includes(base.before.paymentStatus) && base.before.paymentStatus !== after.status);
  if (!changed) continue;
  const coursePrice = coursePricing(course);
  enrollmentChanges.push({
    ...base,
    after: { discount: after.discount, finalFee: after.total, totalPaid: after.paid, dueAmount: after.due, paymentStatus: after.status },
    reason: !same(recorded, after.discount)
      ? `${money(recorded)} was the price after discount, recorded as the discount`
      : "total / due / status recomputed from fee − discount − paid",
    courseNow: same(coursePrice.fee, fee) && !same(coursePrice.finalFee, after.total) ? `training now says pays ${money(coursePrice.finalFee)}` : "",
  });
}

// ---------------------------------------------------------- manual invoices
const manualChanges = [];
for (const doc of invoicesSnap.docs) {
  const item = doc.data();
  const after = invoiceTotals({ fee: item.subtotal, discount: item.discount, paid: item.paidAmount });
  const status = item.status === "Cancelled" ? "Cancelled" : after.status;
  if (same(item.totalAmount, after.total) && same(item.dueAmount, after.due) && (item.status || "Unpaid") === status) continue;
  manualChanges.push({
    id: doc.id,
    invoiceNumber: item.invoiceNumber,
    student: studentName(item.studentId),
    before: { totalAmount: roundMoney(item.totalAmount), dueAmount: roundMoney(item.dueAmount), status: item.status || "" },
    after: { totalAmount: after.total, dueAmount: after.due, status },
  });
}

// ------------------------------------------------- trainings without a batch
const enrolledCourseIds = new Set(enrollmentsSnap.docs.map((doc) => doc.data().courseId));
const emptyBatch = [...courses]
  .filter(([id, course]) => enrolledCourseIds.has(id) && !String(course.batchName || "").trim())
  .map(([id, course]) => ({ id, title: course.title || "Untitled training", shown: batchLabel(course) || "—" }));

// ------------------------------------------------------------------- report
const lines = [];
const out = (line = "") => lines.push(line);
out(`# Invoice discount correction: ${APPLY ? "APPLIED" : "dry run (nothing written)"}`);
out();
out(`Run ${new Date().toISOString()} · project ${projectId} · ${courses.size} trainings, ${enrollmentsSnap.size} enrollments, ${invoicesSnap.size} manual invoices read.`);
out();
out(`- Course-fee invoices to correct: **${enrollmentChanges.length}**`);
out(`- Trainings to store an explicit discount on: **${courseChanges.length}**`);
out(`- Manual invoices to correct: **${manualChanges.length}**`);
out(`- Need a decision (never changed by --apply): **${courseDecisions.length + enrollmentDecisions.length}**`);
out();

const byTraining = new Map();
for (const row of enrollmentChanges) {
  const key = `${row.training}|${row.before.discount}|${row.after.discount}`;
  const group = byTraining.get(key) || { training: row.training, batch: row.batch, row, count: 0, withdrawn: 0, courseNow: row.courseNow };
  group.count += 1;
  if (row.withdrawn) group.withdrawn += 1;
  byTraining.set(key, group);
}
out("## Course-fee invoices, by training");
out();
out("| Training | Invoices | Fee | Discount before → after | Total before → after | Due before → after | Note |");
out("|---|---:|---:|---|---|---|---|");
for (const group of byTraining.values()) {
  const { row } = group;
  out(`| ${group.training} | ${group.count}${group.withdrawn ? ` (${group.withdrawn} withdrawn)` : ""} | ${money(row.fee)} | ${money(row.before.discount)} → **${money(row.after.discount)}** | ${money(row.before.finalFee)} → **${money(row.after.finalFee)}** | ${money(row.before.dueAmount)} → **${money(row.after.dueAmount)}** | ${group.courseNow} |`);
}
out();
out("## Every course-fee invoice that changes");
out();
out("| Invoice | Student | Training | Batch | Enrolled | Discount | Total | Paid | Due | Status |");
out("|---|---|---|---|---|---|---|---|---|---|");
for (const row of [...enrollmentChanges].sort((a, b) => a.invoiceNumber.localeCompare(b.invoiceNumber))) {
  out(`| ${row.invoiceNumber}${row.withdrawn ? " (withdrawn)" : ""} | ${row.student} | ${row.training} | ${row.batch} | ${row.enrolled} | ${money(row.before.discount)} → ${money(row.after.discount)} | ${money(row.before.finalFee)} → ${money(row.after.finalFee)} | ${money(row.after.totalPaid)} | ${money(row.before.dueAmount)} → ${money(row.after.dueAmount)} | ${row.before.paymentStatus} → ${row.after.paymentStatus} |`);
}
out();
out("## Trainings: discount stored explicitly as the amount off");
out();
out("The Training form now asks for the discount as an amount off. These trainings still hold only the old field; this is how it is read (the smaller of the two readings is the discount).");
out();
out("| Training | Status | Price | Old \"Discount Price\" | Training card showed | Discount (S$ off) | Student pays |");
out("|---|---|---:|---:|---|---:|---:|");
for (const row of courseChanges) {
  out(`| ${row.title} | ${row.status} | ${money(row.fee)} | ${money(row.discountPrice)} | ${row.shownOnCard} | **${money(row.discount)}** | **${money(row.finalFee)}** |`);
}
out();
if (manualChanges.length) {
  out("## Manual invoices");
  out();
  out("| Invoice | Student | Total | Due | Status |");
  out("|---|---|---|---|---|");
  for (const row of manualChanges) {
    out(`| ${row.invoiceNumber} | ${row.student} | ${money(row.before.totalAmount)} → ${money(row.after.totalAmount)} | ${money(row.before.dueAmount)} → ${money(row.after.dueAmount)} | ${row.before.status} → ${row.after.status} |`);
  }
  out();
}
out("## Needs a decision (not changed)");
out();
if (!courseDecisions.length && !enrollmentDecisions.length) out("None.");
for (const row of courseDecisions) out(`- Training **${row.title}** (${row.status}), price ${money(row.fee)}, old value ${money(row.discountPrice)}: ${row.why}. Until someone opens it in Training and saves, it is read as ${money(row.discount)} off (pays ${money(row.finalFee)}).`);
for (const row of enrollmentDecisions) out(`- Invoice **${row.invoiceNumber}** (${row.student}, ${row.training}): ${row.why}.`);
out();
out("## Trainings with an empty Batch / Class Name");
out();
out("Invoices showed \"—\" as the Batch for these. The invoice now takes the batch from the title when it can; filling in Batch / Class Name under Training sets it properly (invoices read it live).");
out();
for (const row of emptyBatch) out(`- ${row.title}: invoice now shows **${row.shown}**`);
const report = lines.join("\n") + "\n";

if (reportPath) writeFileSync(reportPath, report);
console.log(report.split("\n## Every course-fee invoice")[0]);
if (reportPath) console.log(`Full report: ${reportPath}`);

// -------------------------------------------------------------------- apply
if (APPLY) {
  writeFileSync(
    backupPath,
    JSON.stringify(
      {
        takenAt: new Date().toISOString(),
        projectId,
        enrollments: enrollmentChanges.map((row) => ({ id: row.id, invoiceNumber: row.invoiceNumber, before: row.before })),
        courses: courseChanges.map((row) => ({ id: row.id, discountPrice: row.discountPrice, discountAmount: courses.get(row.id).discountAmount ?? null })),
        invoices: manualChanges.map((row) => ({ id: row.id, invoiceNumber: row.invoiceNumber, before: row.before })),
      },
      null,
      2,
    ),
  );
  const writes = [];
  const now = FieldValue.serverTimestamp();
  for (const row of enrollmentChanges) {
    writes.push([db.collection("enrollments").doc(row.id), {
      discount: row.after.discount,
      finalFee: row.after.finalFee,
      dueAmount: row.after.dueAmount,
      paymentStatus: row.after.paymentStatus,
      feeCorrection: { correctedAt: now, reason: row.reason, before: row.before },
      updatedAt: now,
    }]);
  }
  for (const row of courseChanges) {
    writes.push([db.collection("courses").doc(row.id), {
      discountAmount: row.discount > 0 ? row.discount : null,
      discountPrice: row.discount > 0 ? row.finalFee : null,
      pricingCorrection: { correctedAt: now, before: { discountPrice: row.discountPrice } },
      updatedAt: now,
    }]);
  }
  for (const row of manualChanges) {
    writes.push([db.collection("invoices").doc(row.id), { totalAmount: row.after.totalAmount, dueAmount: row.after.dueAmount, status: row.after.status, updatedAt: now }]);
  }
  for (let start = 0; start < writes.length; start += 400) {
    const batch = db.batch();
    for (const [ref, data] of writes.slice(start, start + 400)) batch.update(ref, data);
    await batch.commit();
  }
  console.log(`Applied ${writes.length} updates. Old values saved to ${backupPath}.`);
}
