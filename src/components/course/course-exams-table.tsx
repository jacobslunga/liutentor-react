import { useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { CheckIcon, MinusIcon } from "lucide-react";
import { memo, useCallback, useMemo, useState } from "react";
import { ExamDownloadMenu } from "./exam-download-menu";
import { getExamPrefix } from "@/lib/exams";
import { cn } from "@/lib/utils";
import { examDetailQuery } from "@/queries/exams";
import {
  sortExams,
  type ExamSortBy,
  type ExamSortDirection,
} from "@/stores/exam-sort";
import type { Exam } from "@/types/exam";
import { ExamStatsDialog } from "./exam-stats-dialog";
import { Button } from "@/components/ui/button";

const GRID_COLS =
  "grid grid-cols-[minmax(0,1fr)_2rem_4rem_3rem] items-center gap-x-1 px-2 sm:gap-x-4 sm:px-4 sm:grid-cols-[minmax(0,3fr)_minmax(64px,1fr)_minmax(88px,1fr)_3rem]";

interface CourseExamsTableProps {
  courseCode: string;
  exams: Exam[];
  sortBy: ExamSortBy;
  sortDirection: ExamSortDirection;
}

export function CourseExamsTable({
  courseCode,
  exams,
  sortBy,
  sortDirection,
}: CourseExamsTableProps) {
  const navigate = useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [activeFilters, setActiveFilters] = useState<Set<string>>(new Set());

  const examTarget = useCallback(
    (examId: number) =>
      ({
        to: "/search/$courseCode/$examId",
        params: { courseCode, examId: String(examId) },
      }) as const,
    [courseCode],
  );
  const openExam = useCallback(
    (examId: number) => void navigate(examTarget(examId)),
    [navigate, examTarget],
  );
  const prefetchExam = useCallback(
    (examId: number) => {
      void router.preloadRoute(examTarget(examId));
      void queryClient.prefetchQuery(examDetailQuery(examId));
    },
    [router, queryClient, examTarget],
  );

  const prefixes = useMemo(
    () => [...new Set(exams.map(getExamPrefix).filter(Boolean))],
    [exams],
  );

  const visibleExams = useMemo(() => {
    const sorted = sortExams(exams, sortBy, sortDirection);
    return activeFilters.size
      ? sorted.filter((e) => activeFilters.has(getExamPrefix(e)))
      : sorted;
  }, [exams, sortBy, sortDirection, activeFilters]);

  const [selection, setSelection] = useState<Set<number> | null>(null);
  const selected = visibleExams.filter((exam) => selection?.has(exam.id));
  const allSelected = selected.length === visibleExams.length;
  const toggleExam = useCallback((id: number) => {
    setSelection((current) => {
      if (!current) return null;
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  function toggleFilter(prefix: string) {
    setSelection(null);
    setActiveFilters((current) => {
      const next = new Set(current);
      if (next.has(prefix)) next.delete(prefix);
      else next.add(prefix);
      return next;
    });
  }

  return (
    <div
      className="flex w-full flex-col gap-3"
      onKeyDown={(event) => {
        if (selection && event.key === "Escape" && !event.defaultPrevented)
          setSelection(null);
      }}
    >
      {prefixes.length > 1 && (
        <div className="flex w-full flex-wrap gap-2">
          {prefixes.map((prefix) => (
            <Button
              key={prefix}
              size="sm"
              variant={activeFilters.has(prefix) ? "default" : "outline"}
              onClick={() => toggleFilter(prefix)}
            >
              {prefix}
            </Button>
          ))}
        </div>
      )}

      <div className="w-full overflow-x-auto rounded-xl border border-border bg-background">
        <div className="w-full overflow-hidden rounded-xl">
          <div
            className={cn(
              GRID_COLS,
              "border-b border-border bg-muted/50 py-1.5",
            )}
          >
            <div className="text-xs text-muted-foreground">Tentamen</div>
            <div className="text-center text-xs text-muted-foreground">
              Facit
            </div>
            <div className="text-right text-xs text-muted-foreground sm:pr-2.5">
              Godkänd
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="justify-self-end px-1 text-primary"
              aria-pressed={!!selection}
              onClick={() => setSelection(selection ? null : new Set())}
            >
              {selection ? "Klar" : "Välj"}
            </Button>
          </div>

          {visibleExams.map((exam) => (
            <ExamRow
              key={exam.id}
              exam={exam}
              courseCode={courseCode}
              checked={selection?.has(exam.id)}
              onOpen={selection ? toggleExam : openExam}
              onPrefetch={prefetchExam}
            />
          ))}
        </div>
      </div>
      {selection && (
        <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 grid grid-cols-2 items-center justify-items-center gap-1 rounded-xl border bg-background p-2 shadow motion-safe:animate-in motion-safe:duration-75 motion-safe:fade-in-0 sm:flex sm:justify-between">
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              setSelection(
                new Set(allSelected ? [] : visibleExams.map((e) => e.id)),
              )
            }
          >
            {allSelected ? "Avmarkera alla" : "Välj alla"}
          </Button>
          <span aria-live="polite" className="text-sm tabular-nums">
            {selected.length} {selected.length === 1 ? "vald" : "valda"}
          </span>
          <ExamDownloadMenu courseCode={courseCode} exams={selected} bulk />
          <Button variant="ghost" size="sm" onClick={() => setSelection(null)}>
            Klar
          </Button>
        </div>
      )}
    </div>
  );
}

const ExamRow = memo(function ExamRow({
  exam,
  courseCode,
  checked,
  onOpen,
  onPrefetch,
}: {
  exam: Exam;
  courseCode: string;
  checked?: boolean;
  onOpen: (examId: number) => void;
  onPrefetch: (examId: number) => void;
}) {
  const prefix = getExamPrefix(exam);
  const label = exam.exam_name.replace(exam.exam_date, "").trim();
  const prefetch = () => onPrefetch(exam.id);

  return (
    <div
      className={cn(
        GRID_COLS,
        "relative min-h-14 border-b border-border py-2 transition-colors last:border-0",
        checked
          ? "bg-selected hover:bg-selected-hover"
          : "has-[>button:first-child:hover]:bg-muted/50",
      )}
      onMouseEnter={checked === undefined ? prefetch : undefined}
    >
      <button
        type="button"
        className="absolute inset-0 w-full cursor-pointer focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        role={checked === undefined ? "link" : "checkbox"}
        aria-checked={checked}
        aria-label={exam.exam_name}
        onFocus={checked === undefined ? prefetch : undefined}
        onClick={() => onOpen(exam.id)}
      />
      <div
        className={cn(
          "pointer-events-none relative flex min-w-0 items-center",
          checked !== undefined && "pl-7 sm:pl-9",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "absolute left-0 motion-safe:transition-opacity motion-safe:duration-75 motion-safe:ease-out",
            checked === undefined && "opacity-0",
          )}
        >
          <span
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-full border motion-safe:transition-colors",
              checked
                ? "border-primary bg-primary text-primary-foreground"
                : "border-muted-foreground",
            )}
          >
            <CheckIcon
              className={cn(
                "size-3.5 motion-safe:transition-transform",
                !checked && "scale-0",
              )}
              strokeWidth={3}
            />
          </span>
        </span>
        <div className="flex min-w-0 flex-col gap-x-4 gap-y-0.5 sm:flex-row sm:flex-wrap sm:items-baseline">
          <time
            dateTime={exam.exam_date}
            className="text-sm font-medium whitespace-nowrap tabular-nums"
          >
            {exam.exam_date}
          </time>
          {label && (
            <span
              className={cn(
                "text-xs wrap-anywhere text-muted-foreground",
                label === prefix && "font-mono",
              )}
            >
              {label}
            </span>
          )}
        </div>
      </div>

      <div className="pointer-events-none flex justify-center">
        {exam.has_solution ? (
          <CheckIcon className="size-4 text-success" />
        ) : (
          <MinusIcon className="size-4 text-muted-foreground/30" />
        )}
      </div>

      <div
        className="relative flex flex-col items-end gap-1 text-right inert:pointer-events-none"
        inert={checked !== undefined}
      >
        <ExamStatsDialog
          statistics={exam.statistics}
          date={exam.exam_date}
          passRate={exam.pass_rate}
        />
      </div>
      <div className="justify-self-end" hidden={checked !== undefined}>
        <RowDownloadMenu courseCode={courseCode} exam={exam} />
      </div>
    </div>
  );
});

const RowDownloadMenu = memo(function RowDownloadMenu({
  courseCode,
  exam,
}: {
  courseCode: string;
  exam: Exam;
}) {
  return <ExamDownloadMenu courseCode={courseCode} exams={[exam]} />;
});
