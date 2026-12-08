// Fee math shared by the server (enrollment, payments, invoices, PDFs) and
// the UI (Training form, cards, My Payments), so every screen and every
// invoice uses the same formula:
//
//   total = fee − discount   (discount kept between 0 and the fee)
//   due   = total − paid     (never below zero)
//
// A training's discount is stored as `discountAmount`: the S$ taken off
// the course price. Older trainings only have `discountPrice`, a field
// whose meaning was never clear: the Training form labelled it "Discount
// Price" and showed it as the price after discount, but enrollment read it
// as the amount off, and staff typed it both ways (298 with 248, and 298
// with 50, both meaning "S$50 off"). See legacyDiscount below.

export const roundMoney = (value) => Math.round((Number(value) || 0) * 100) / 100;

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);

export function paymentStatus(total, paid) {
  if (paid >= total) return "Paid";
  if (paid > 0) return "Partial";
  return "Unpaid";
}

export function invoiceTotals({ fee, discount, paid }) {
  const subtotal = Math.max(0, roundMoney(fee));
  const off = Math.min(Math.max(0, roundMoney(discount)), subtotal);
  const total = roundMoney(subtotal - off);
  const totalPaid = Math.max(0, roundMoney(paid));
  const due = Math.max(0, roundMoney(total - totalPaid));
  return { subtotal, discount: off, total, paid: totalPaid, due, status: paymentStatus(total, totalPaid) };
}

// A training saved before `discountAmount` existed. Both readings of its
// `discountPrice` are possible, so the smaller one is taken as the
// discount: 298 with 248 and 298 with 50 both mean S$50 off, the student
// pays S$248. That matches every training on record (Dec 2026) and is
// only a fallback: saving the training, or the one-off
// scripts/fix-invoice-discounts.mjs, stores an explicit discountAmount.
export function legacyDiscount(fee, discountPrice) {
  if (discountPrice === null || discountPrice === undefined || discountPrice === "") return 0;
  const value = roundMoney(discountPrice);
  if (!(value > 0) || value >= fee) return 0;
  return Math.min(value, roundMoney(fee - value));
}

// What a training costs now: { fee, discount, finalFee, percentOff }.
export function coursePricing(course) {
  const fee = Math.max(0, roundMoney(course?.price));
  const discount = isNumber(course?.discountAmount) ? course.discountAmount : legacyDiscount(fee, course?.discountPrice);
  const totals = invoiceTotals({ fee, discount, paid: 0 });
  return {
    fee: totals.subtotal,
    discount: totals.discount,
    finalFee: totals.total,
    percentOff: totals.subtotal > 0 ? Math.round((totals.discount / totals.subtotal) * 100) : 0,
  };
}

// One enrollment's invoice, from the fee and discount it was enrolled at
// (never the training's current price). Enrollments made before pricing
// existed have only a finalFee, or nothing at all.
export function enrollmentTotals(enrollment) {
  const hasFee = isNumber(enrollment?.trainingFee);
  return invoiceTotals({
    fee: hasFee ? enrollment.trainingFee : enrollment?.finalFee,
    discount: hasFee ? enrollment.discount : 0,
    paid: enrollment?.totalPaid,
  });
}

// The "Batch" shown on invoices. Several trainings carry the batch only in
// the title ("Batch 26 - MS Office") and leave Batch / Class Name empty.
export function batchLabel(course) {
  const name = String(course?.batchName || "").trim();
  if (name) return name;
  const match = /\bbatch\s*[-#:]?\s*(\d+[a-z]?)\b/i.exec(String(course?.title || ""));
  return match ? `Batch ${match[1]}` : "";
}
