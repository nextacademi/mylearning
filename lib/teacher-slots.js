// A training has one Primary teacher and up to MAX_OPTIONAL_TEACHERS
// Optional teachers. Any of them can run a class and take attendance,
// because every one is also written into `teacherIds` (what firestore.rules
// and the attendance screens read).
//
// The optional teachers live in `assistantTeacherIds`. The older single
// `assistantTeacherId` field is still written (= the first optional teacher)
// so trainings saved before this change, and anything that still reads the
// old field, keep working.

export const MAX_OPTIONAL_TEACHERS = 3;

const clean = (ids) => [...new Set((ids || []).filter((id) => typeof id === "string" && id))];

/** The optional teacher ids of a training, old or new shape. */
export function optionalTeacherIds(course) {
  if (Array.isArray(course?.assistantTeacherIds)) return clean(course.assistantTeacherIds);
  return clean([course?.assistantTeacherId]);
}

/** Primary + optional teacher ids of a training. */
export function namedTeacherIds(course) {
  return clean([course?.primaryTeacherId, ...optionalTeacherIds(course)]);
}

/** Exactly MAX_OPTIONAL_TEACHERS form slots ("" = empty). */
export function optionalTeacherSlots(course) {
  const ids = optionalTeacherIds(course).slice(0, MAX_OPTIONAL_TEACHERS);
  return [...ids, ...Array(MAX_OPTIONAL_TEACHERS - ids.length).fill("")];
}
