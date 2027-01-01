import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookIcon,
  CaretDownIcon,
  CheckIcon,
} from "@/components/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { getExamPrefix } from "@/lib/exams";
import { cn } from "@/lib/utils";
import { sortExams, useExamSortPreference } from "@/stores/exam-sort";
import type { Exam } from "@/types/exam";
import { Button } from "@/components/ui/button";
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
  triggerSize?: "xs" | "sm" | "default";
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
        <Button variant="outline" size={triggerSize} aria-label="Byt tenta">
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
        className="w-80 max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-xl p-0"
      >
        <div className="flex items-center justify-between border-b py-1.5 pr-2 pl-3">
          <span className="text-xs font-medium">
            Tentor{" "}
            <span className="ml-1 text-muted-foreground">{sorted.length}</span>
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="xs"
                className="text-muted-foreground"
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
        </div>

        <div
          ref={listRef}
          className="max-h-[min(20rem,60dvh)] overflow-y-auto overscroll-contain"
        >
          <div className="p-1">
            {sorted.map((exam) => {
              const current = String(exam.id) === examId;
              return (
                <button
                  key={exam.id}
                  type="button"
                  data-current={current}
                  aria-current={current ? "page" : undefined}
                  className={cn(
                    "grid h-9 w-full grid-cols-[1rem_5.5rem_1fr_1rem_3.5rem] items-center gap-2 rounded-lg px-2 text-left text-xs tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    current
                      ? "bg-selected hover:bg-selected-hover focus-visible:bg-selected-hover"
                      : "hover:bg-hover focus-visible:bg-hover",
                  )}
                  onClick={() => pick(exam)}
                >
                  {current && <CheckIcon className="size-4 text-primary" />}
                  <span className="col-start-2 text-sm font-medium">
                    {exam.exam_date}
                  </span>
                  <span className="truncate text-muted-foreground">
                    {getExamPrefix(exam)}
                  </span>
                  {exam.has_solution && (
                    <span title="Facit finns" className="text-primary">
                      <BookIcon className="size-4" />
                      <span className="sr-only">Facit finns</span>
                    </span>
                  )}
                  <span
                    title="Andel godkända"
                    className="col-start-5 text-right text-muted-foreground"
                  >
                    {hasPassRate(exam)
                      ? `${Number(exam.pass_rate).toFixed(1)}%`
                      : "–"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
