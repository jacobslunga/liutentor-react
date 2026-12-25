import { lazy, memo, Suspense, useMemo, useState, type ReactNode } from "react";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import {
  groupExamsByType,
  recentPassRate,
  type CourseStats,
  type GradeEntry,
} from "@/lib/course-stats";
import type { Exam } from "@/types/exam";

const CourseStatsPassRate = lazy(() =>
  import("./course-stats-pass-rate").then((m) => ({
    default: m.CourseStatsPassRate,
  })),
);

export const CourseStatsPanel = memo(function CourseStatsPanel({
  exams,
}: {
  exams: Exam[];
}) {
  // Exam types use different grade scales, so they are never mixed.
  const types = useMemo(() => groupExamsByType(exams), [exams]);
  const [selected, setSelected] = useState<string | null>(null);
  const active = types.find((t) => t.type === selected) ?? types[0];

  if (!active)
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Det finns ingen statistik för den här kursen än.
      </p>
    );

  return (
    <div className="flex flex-col gap-10 pt-2">
      <div className="flex flex-col gap-4">
        {types.length > 1 && (
          <div className="max-w-full overflow-x-auto">
            <SegmentedControl
              aria-label="Typ av examination"
              size="sm"
              value={active.type}
              onValueChange={setSelected}
              options={types.map(({ type }) => ({
                value: type,
                label: type || "Övrigt",
              }))}
            />
          </div>
        )}
        <KeyFigures exams={active.exams} stats={active.stats} />
      </div>

      {active.stats.hasGradeData && (
        <Section title="Betygsfördelning">
          <GradeRows grades={active.stats.grades} />
        </Section>
      )}

      {active.stats.hasPassRateData && (
        <Section title="Godkända per tentatillfälle">
          <Suspense fallback={<Skeleton className="h-64 w-full" />}>
            <CourseStatsPassRate
              points={active.stats.series}
              average={active.stats.overallPassRate ?? 0}
            />
          </Suspense>
        </Section>
      )}

      <p className="text-xs text-muted-foreground">
        Statistik från{" "}
        <a
          href="https://ysektionen.se/student/tentastatistik/"
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          Y-Sektionen
        </a>
      </p>
    </div>
  );
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-base font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function KeyFigures({ exams, stats }: { exams: Exam[]; stats: CourseStats }) {
  const recent = useMemo(() => recentPassRate(exams), [exams]);
  const { overallPassRate: average, totalStudents, grades } = stats;
  const top = grades.find((g) => g.key === "5" || g.key === "VG");

  return (
    <dl className="grid divide-y rounded-md border bg-card sm:auto-cols-fr sm:grid-flow-col sm:divide-x sm:divide-y-0">
      {average !== undefined && (
        <Figure
          label="Klarar tentan"
          value={`${Math.round(average)}%`}
          note={
            totalStudents > 0
              ? `av ${totalStudents.toLocaleString("sv-SE")} skrivningar`
              : "i snitt"
          }
        />
      )}
      {recent !== undefined && average !== undefined && (
        <Figure
          label="Senaste året"
          value={`${Math.round(recent)}%`}
          note={compareToAverage(Math.round(recent) - Math.round(average))}
        />
      )}
      {top && (
        <Figure
          label={`Får betyg ${top.key}`}
          value={`${Math.round(top.pct) || "<1"}%`}
          note={`ungefär 1 av ${Math.round(100 / top.pct).toLocaleString("sv-SE")}`}
        />
      )}
    </dl>
  );
}

function compareToAverage(diff: number) {
  if (diff === 0) return "samma som snittet";
  const unit = Math.abs(diff) === 1 ? "procentenhet" : "procentenheter";
  return `${Math.abs(diff)} ${unit} ${diff > 0 ? "över" : "under"} snittet`;
}

function Figure({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-3xl font-semibold tabular-nums">{value}</dd>
      <dd className="text-sm text-muted-foreground">{note}</dd>
    </div>
  );
}

function GradeRows({ grades }: { grades: GradeEntry[] }) {
  const max = Math.max(...grades.map((g) => g.pct));
  return (
    <ul className="flex flex-col gap-2.5 text-sm">
      {grades.map((grade) => (
        <li
          key={grade.key}
          className="grid grid-cols-[1.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 sm:grid-cols-[1.5rem_minmax(0,1fr)_3.5rem_4rem]"
        >
          <span className="font-semibold">{grade.key}</span>
          <span
            aria-hidden="true"
            className="h-6 min-w-1 rounded-sm"
            style={{
              width: `${(grade.pct / max) * 100}%`,
              background: grade.color,
            }}
          />
          <span className="text-right font-medium tabular-nums">
            {grade.pct.toLocaleString("sv-SE", { maximumFractionDigits: 1 })}%
          </span>
          <span className="hidden text-right text-muted-foreground tabular-nums sm:block">
            {grade.value.toLocaleString("sv-SE")} st
          </span>
        </li>
      ))}
    </ul>
  );
}
