import { FieldValue } from "firebase-admin/firestore";

// A teacher sees a training only through `courses.teacherIds` (the Training
// API's teacher query and firestore.rules both read that field). Batches
// (`classes`) carry their own `teacherIds`, so a teacher added to a batch
// alone could teach it yet never see it. These helpers keep the two lists
// in step: anyone on a batch is also on its training.

const unique = (ids) => [...new Set(ids.filter((id) => typeof id === "string" && id))];

/** Only the user ids that still have a profile (an update on a missing doc fails the whole batch). */
async function existingUsers(db, ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 300) {
    const snaps = await db.getAll(...ids.slice(i, i + 300).map((id) => db.collection("users").doc(id)));
    for (const snap of snaps) if (snap.exists) out.push(snap.id);
  }
  return out;
}

/** Puts the teacher on the training that owns the batch. */
export async function addTeacherToCourse(db, courseId, teacherId) {
  if (!courseId || !teacherId) return;
  const ref = db.collection("courses").doc(courseId);
  const snap = await ref.get();
  if (!snap.exists) return;
  if ((snap.data().teacherIds || []).includes(teacherId)) return;
  await ref.update({ teacherIds: FieldValue.arrayUnion(teacherId), updatedAt: FieldValue.serverTimestamp() });
}

/**
 * Takes the teacher off the training after they left one of its batches,
 * unless they are still its primary/assistant teacher or still teach another
 * of its batches.
 */
export async function removeTeacherFromCourseIfUnused(db, courseId, teacherId) {
  if (!courseId || !teacherId) return;
  const ref = db.collection("courses").doc(courseId);
  const snap = await ref.get();
  if (!snap.exists) return;
  const course = snap.data();
  if (!(course.teacherIds || []).includes(teacherId)) return;
  if (course.primaryTeacherId === teacherId || course.assistantTeacherId === teacherId) return;
  const classes = await db.collection("classes").where("courseId", "==", courseId).get();
  if (classes.docs.some((doc) => (doc.data().teacherIds || []).includes(teacherId))) return;
  await ref.update({ teacherIds: FieldValue.arrayRemove(teacherId), updatedAt: FieldValue.serverTimestamp() });
}

/** Takes the teacher off every batch of a training they were removed from. */
export async function removeTeacherFromCourseClasses(db, courseId, teacherId) {
  if (!courseId || !teacherId) return;
  const classes = await db.collection("classes").where("courseId", "==", courseId).get();
  const affected = classes.docs.filter((doc) => (doc.data().teacherIds || []).includes(teacherId));
  if (!affected.length) return;
  const batch = db.batch();
  for (const doc of affected) {
    batch.update(doc.ref, { teacherIds: FieldValue.arrayRemove(teacherId), updatedAt: FieldValue.serverTimestamp() });
  }
  await batch.commit();
}

/**
 * Repairs assignments made before batches and trainings were kept in step:
 * finds the batches this teacher is on whose training does not list them yet,
 * adds them to those trainings and returns the training documents.
 */
export async function healTeacherCourses(db, uid, knownCourseIds) {
  const known = new Set(knownCourseIds);
  const classes = await db.collection("classes").where("teacherIds", "array-contains", uid).get();
  const missing = unique(classes.docs.map((doc) => doc.data().courseId)).filter((id) => !known.has(id));
  if (!missing.length) return [];
  const snaps = await db.getAll(...missing.map((id) => db.collection("courses").doc(id)));
  const found = snaps.filter((snap) => snap.exists);
  if (!found.length) return [];
  const batch = db.batch();
  for (const snap of found) batch.update(snap.ref, { teacherIds: FieldValue.arrayUnion(uid) });
  await batch.commit();
  console.info("[course-teachers] added teacher to trainings of their batches", { uid, courseIds: found.map((snap) => snap.id) });
  return found.map((snap) => ({ id: snap.id, ...snap.data(), teacherIds: unique([...(snap.data().teacherIds || []), uid]) }));
}

/**
 * A teacher sees students through `users.teacherIds` (set at enrollment from
 * the training's teachers). When a teacher joins later, give them the students
 * already enrolled in that batch (field "classId") or training ("courseId").
 */
export async function addTeacherToStudents(db, field, value, teacherIds) {
  const ids = unique(teacherIds || []);
  if (!value || !ids.length) return 0;
  const enrollments = await db.collection("enrollments").where(field, "==", value).get();
  const studentIds = await existingUsers(db, unique(enrollments.docs.map((doc) => doc.data()).filter((entry) => entry.status !== "withdrawn").map((entry) => entry.studentId)));
  for (let i = 0; i < studentIds.length; i += 400) {
    const batch = db.batch();
    for (const studentId of studentIds.slice(i, i + 400)) {
      batch.update(db.collection("users").doc(studentId), { teacherIds: FieldValue.arrayUnion(...ids) });
    }
    await batch.commit();
  }
  return studentIds.length;
}

/**
 * One pass over data the Teacher Assignment page already loads: every teacher
 * on a batch but missing from its training is added to the training and to
 * that batch's enrolled students. Updates the given course objects in place
 * and returns how many trainings were repaired. Does nothing once data is clean.
 */
export async function repairTeacherLinks(db, courses, classes, enrollments) {
  const courseById = new Map(courses.map((course) => [course.id, course]));
  const ops = [];
  let repaired = 0;
  for (const cls of classes) {
    const course = courseById.get(cls.courseId);
    if (!course) continue;
    const current = Array.isArray(course.teacherIds) ? course.teacherIds : [];
    const missing = unique((cls.teacherIds || []).filter((id) => !current.includes(id)));
    if (!missing.length) continue;
    course.teacherIds = unique([...current, ...missing]);
    repaired += 1;
    ops.push([db.collection("courses").doc(course.id), { teacherIds: FieldValue.arrayUnion(...missing) }]);
    const studentIds = await existingUsers(db, unique(enrollments.filter((entry) => entry.classId === cls.id && entry.status !== "withdrawn").map((entry) => entry.studentId)));
    for (const studentId of studentIds) ops.push([db.collection("users").doc(studentId), { teacherIds: FieldValue.arrayUnion(...missing) }]);
    console.info("[course-teachers] repaired batch teachers missing from training", { courseId: course.id, classId: cls.id, teacherIds: missing, students: studentIds.length });
  }
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const [ref, patch] of ops.slice(i, i + 400)) batch.update(ref, patch);
    await batch.commit();
  }
  return repaired;
}

/**
 * The training form only sets the primary and assistant teacher. Anyone else
 * on the list (added from Teacher Assignment) stays on it when the form is
 * saved; only the previous primary/assistant are replaced.
 */
export function keepExtraTeachers(previousIds, previousPrimary, previousAssistant, nextIds) {
  const replaced = new Set([previousPrimary, previousAssistant].filter(Boolean));
  const extras = (previousIds || []).filter((id) => !replaced.has(id));
  return unique([...nextIds, ...extras]);
}
