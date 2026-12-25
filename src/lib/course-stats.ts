import { getExamPrefix } from "@/lib/exams";
import type { Exam } from "@/types/exam";

const GRADE_ORDER = ["VG", "5", "4", "3", "G", "U"] as const;

/** CSS color for each grade; defined in `src/styles/palettes.css`. */
export const GRADE_COLORS: Record<string, string> = {
  VG: "var(--grade-vg)",
  "5": "var(--grade-5)",
  "4": "var(--grade-4)",
  "3": "var(--grade-3)",
  G: "var(--grade-g)",
  U: "var(--grade-u)",
};

export interface PassRatePoint {
  timestamp: number;
  rate: number | undefined;
  date: string;
  names: string[];
  students: number;
}

export interface GradeEntry {
  key: string;
  value: number;
  pct: number;
  color: string;
}

export interface CourseStats {
  series: PassRatePoint[];
  measuredPoints: PassRatePoint[];
  grades: GradeEntry[];
  totalStudents: number;
  overallPassRate: number | undefined;
  hasPassRateData: boolean;
  hasGradeData: boolean;
  hasAnyData: boolean;
}

function studentCount(exam: Exam) {
  return Object.values(exam.statistics ?? {}).reduce(
    (sum, n) => sum + Number(n || 0),
    0,
  );
}

export function computeCourseStats(exams: Exam[]): CourseStats {
  const sorted = [...exams].sort((a, b) => {
    const diff =
      new Date(a.exam_date).getTime() - new Date(b.exam_date).getTime();
    return diff !== 0 ? diff : a.exam_name.localeCompare(b.exam_name);
  });

  const byDate = new Map<string, Exam[]>();
  for (const exam of sorted) {
    const date = exam.exam_date.slice(0, 10);
    byDate.set(date, [...(byDate.get(date) ?? []), exam]);
  }

  const series: PassRatePoint[] = [...byDate].map(([date, group]) => {
    const measured = group.filter((e) => Number(e.pass_rate ?? 0) > 0);
    const students = group.reduce((sum, e) => sum + studentCount(e), 0);
    const weight = measured.reduce((sum, e) => sum + studentCount(e), 0);

    const rate = measured.length
      ? weight > 0
        ? measured.reduce(
            (sum, e) => sum + Number(e.pass_rate) * studentCount(e),
            0,
          ) / weight
        : measured.reduce((sum, e) => sum + Number(e.pass_rate), 0) /
          measured.length
      : undefined;

    return {
      timestamp: new Date(date).getTime(),
      rate,
      date,
      names: group.map((e) => e.exam_name),
      students,
    };
  });

  const totals = new Map<string, number>();
  for (const exam of sorted) {
    for (const [key, count] of Object.entries(exam.statistics ?? {})) {
      if (!(key in GRADE_COLORS)) continue;
      totals.set(key, (totals.get(key) ?? 0) + Number(count || 0));
    }
  }
  const gradeTotal = [...totals.values()].reduce((sum, n) => sum + n, 0);

  const grades: GradeEntry[] = GRADE_ORDER.filter(
    (key) => (totals.get(key) ?? 0) > 0,
  ).map((key) => ({
    key,
    value: totals.get(key) ?? 0,
    pct: gradeTotal ? ((totals.get(key) ?? 0) / gradeTotal) * 100 : 0,
    color: GRADE_COLORS[key],
  }));

  const totalStudents = grades.reduce((sum, g) => sum + g.value, 0);
  const measuredPoints = series.filter((p) => p.rate !== undefined);
  const hasPassRateData = measuredPoints.length > 0;
  const hasGradeData = totalStudents > 0;

  let overallPassRate: number | undefined;
  if (hasGradeData) {
    const failed = grades.find((g) => g.key === "U")?.value ?? 0;
    overallPassRate = ((totalStudents - failed) / totalStudents) * 100;
  } else if (hasPassRateData) {
    overallPassRate =
      measuredPoints.reduce((sum, p) => sum + (p.rate ?? 0), 0) /
      measuredPoints.length;
  }

  return {
    series,
    measuredPoints,
    grades,
    totalStudents,
    overallPassRate,
    hasPassRateData,
    hasGradeData,
    hasAnyData: hasPassRateData || hasGradeData,
  };
}

/** Splits exams by type (TEN1, KTR1, ...), largest first, skipping types without data. */
export function groupExamsByType(exams: Exam[]) {
  const groups = new Map<string, Exam[]>();
  for (const exam of exams) {
    const type = getExamPrefix(exam);
    groups.set(type, [...(groups.get(type) ?? []), exam]);
  }
  return [...groups]
    .map(([type, group]) => ({
      type,
      exams: group,
      stats: computeCourseStats(group),
    }))
    .filter(({ stats }) => stats.hasAnyData)
    .sort(
      (a, b) =>
        b.stats.totalStudents - a.stats.totalStudents ||
        b.exams.length - a.exams.length,
    );
}

/** Pass rate for the year up to the latest measured exam, if there is older data. */
export function recentPassRate(exams: Exam[]): number | undefined {
  const measured = exams.filter((e) => Number(e.pass_rate ?? 0) > 0);
  const latest = measured
    .map((e) => e.exam_date.slice(0, 10))
    .sort()
    .at(-1);
  if (!latest) return undefined;
  const cutoff = `${Number(latest.slice(0, 4)) - 1}${latest.slice(4)}`;
  const recent = exams.filter((e) => e.exam_date.slice(0, 10) > cutoff);
  if (!measured.some((e) => e.exam_date.slice(0, 10) <= cutoff))
    return undefined;
  return computeCourseStats(recent).overallPassRate;
}

export function passRateClass(rate: number) {
  if (rate >= 50) return "text-success";
  if (rate >= 30) return "text-warning";
  return "text-destructive";
}
