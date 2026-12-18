import { classes, intervals } from "../supabase/functions/_shared/day.mjs";
import { inAbsence } from "./dates";

const overlaps = (a, b) => a.start < b.end && b.start < a.end;
export function conflicts(day, date, members, rules, previous = undefined) {
  const study = classes(day),
    warnings = [];
  for (const [i, a] of study.entries())
    for (const b of study.slice(i + 1))
      if (overlaps(a, b))
        warnings.push(a.title + " и " + b.title + " · " + b.start);
  for (const person of members) {
    const jobs = intervals(day, previous, String(person.id), rules);
    const prefix = person.fullName + " · ";
    if (inAbsence(person, date)) {
      if (jobs.length) warnings.push(prefix + "наряд во время отсутствия");
      if (study.length) warnings.push(prefix + "отсутствие в день занятий");
    }
    for (const [i, job] of jobs.entries()) {
      if (jobs.slice(i + 1).some((other) => overlaps(job, other)))
        warnings.push(prefix + "смены пересекаются");
      if (!job.start || !job.end) {
        if (study.length)
          warnings.push(
            prefix +
              job.title +
              " и занятия в один день. Уточните время наряда.",
          );
      } else
        for (const lesson of study)
          if (overlaps(job, lesson))
            warnings.push(
              prefix + job.title + " и " + lesson.title + " · " + lesson.start,
            );
    }
  }
  return warnings;
}
