import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CaretDownIcon,
  CheckIcon,
} from "@/components/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { passRateClass } from "@/lib/course-stats";
import { getExamPrefix } from "@/lib/exams";
import { cn } from "@/lib/utils";
import { sortExams, useExamSortPreference } from "@/stores/exam-sort";
import type { Exam } from "@/types/exam";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function hasPassRate(exam: Exam) {
  return Number.isFinite(Number(exam.pass_rate)) && Number(exam.pass_rate) > 0;
}

interface ExamPickerProps {
  exams: Exam[];
  examId: string;
  courseCode: string;

  children: React.ReactNode;
  triggerSize?: "sm" | "default";
  align?: "start" | "center" | "end";
}

export function ExamPicker({
  exams,
  examId,
  courseCode,
  children,
  triggerSize = "default",
  align = "start",
}: ExamPickerProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const { sortBy, sortDirection, setSortBy, setSortDirection } =
    useExamSortPreference("exam-picker");
  const sorted = useMemo(
    () => sortExams(exams, sortBy, sortDirection),
    [exams, sortBy, sortDirection],
  );

  useEffect(() => {
    if (!open) return;
    requestAnimationFrame(() =>
      listRef.current
        ?.querySelector('[data-current="true"]')
        ?.scrollIntoView({ block: "center" }),
    );
  }, [open]);

  function pick(exam: Exam) {
    setOpen(false);
    if (String(exam.id) === examId) return;
    void navigate({
      to: "/search/$courseCode/$examId",
      params: { courseCode, examId: String(exam.id) },
    });
  }

  const DirectionIcon = sortDirection === "desc" ? ArrowDownIcon : ArrowUpIcon;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size={triggerSize}
          className="dark:border-muted-foreground/35"
          aria-label="Byt tenta"
        >
          {children}
          <CaretDownIcon
            className={cn(
              "text-muted-foreground transition-transform duration-200",
              open && "rotate-180",
            )}
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align={align}
        className="w-auto gap-0 p-0 dark:ring-muted-foreground/35 dark:ring-inset"
      >
        <div className="flex items-center justify-between gap-3 border-b px-3 py-2">
          <span className="text-xs font-semibold">Alla tentor</span>
          <div className="flex items-center gap-1.5">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  className="dark:border-muted-foreground/35"
                  aria-label="Sortera tentor"
                >
                  <DirectionIcon />
                  {sortBy === "date" ? "Datum" : "Godkänd"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuLabel>Sortera efter</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={sortBy}
                  onValueChange={(value) => setSortBy(value as typeof sortBy)}
                >
                  <DropdownMenuRadioItem value="date">
                    Datum
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="pass-rate">
                    Godkänd
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Ordning</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={sortDirection}
                  onValueChange={(value) =>
                    setSortDirection(value as typeof sortDirection)
                  }
                >
                  <DropdownMenuRadioItem value="desc">
                    Fallande
                  </DropdownMenuRadioItem>
                  <DropdownMenuRadioItem value="asc">
                    Stigande
                  </DropdownMenuRadioItem>
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
            <span className="rounded-sm bg-muted px-2 py-0.5 font-mono text-xs font-medium text-muted-foreground">
              {sorted.length} st
            </span>
          </div>
        </div>

        <div
          ref={listRef}
          className="max-h-[min(20rem,60dvh)] max-w-[calc(100vw-2rem)] overflow-y-auto"
        >
          <div className="space-y-0.5 p-1.5">
            {sorted.map((exam) => {
              const current = String(exam.id) === examId;
              return (
                <button
                  key={exam.id}
                  type="button"
                  data-current={current}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "relative grid w-full grid-cols-[3.25rem_6.75rem_3.75rem_3.5rem_1rem] items-center gap-x-2 rounded-md px-3 py-2 text-left text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    current
                      ? "bg-selected font-semibold hover:bg-selected-hover focus-visible:bg-selected-hover"
                      : "hover:bg-hover focus-visible:bg-hover",
                  )}
                  onClick={() => pick(exam)}
                >
                  <span className="truncate text-sm font-normal">
                    {getExamPrefix(exam)}
                  </span>
                  <span className="text-sm font-semibold tabular-nums">
                    {exam.exam_date}
                  </span>
                  {exam.has_solution ? (
                    <Badge
                      variant="default"
                      className="col-start-3 justify-self-start"
                    >
                      Facit
                    </Badge>
                  ) : (
                    <span />
                  )}
                  <span
                    className={cn(
                      "col-start-4 justify-self-end font-mono text-xs tabular-nums",
                      hasPassRate(exam)
                        ? passRateClass(exam.pass_rate)
                        : "text-muted-foreground/50",
                    )}
                  >
                    {hasPassRate(exam)
                      ? `${Number(exam.pass_rate).toFixed(1)}%`
                      : "–"}
                  </span>
                  {current ? (
                    <CheckIcon className="col-start-5 size-4 text-primary" />
                  ) : (
                    <span className="col-start-5 size-4" aria-hidden />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
