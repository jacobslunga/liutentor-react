import { useNavigate } from "@tanstack/react-router";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BookIcon,
  CaretDownIcon,
  CheckIcon,
} from "@/components/icons";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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

  async function copyExamLink() {
    try {
      await navigator.clipboard.writeText(location.origin + location.pathname);
      toast.success("Länken till tentan har kopierats");
    } catch {
      toast.error("Kunde inte kopiera länken");
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div role="group" aria-label="Tenta" className="inline-flex items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="secondary"
              size={triggerSize}
              className="rounded-r-none border-r-0 tabular-nums focus-visible:z-10"
              onClick={copyExamLink}
            >
              {children}
              <span className="sr-only">Kopiera länk till tentan</span>
            </Button>
          </TooltipTrigger>
          <TooltipContent>Kopiera länk till tentan</TooltipContent>
        </Tooltip>
        <PopoverTrigger asChild>
          <Button
            variant="secondary"
            size={triggerSize}
            className="relative rounded-l-none border-l-0 px-2 transition-none before:absolute before:inset-y-1 before:left-0 before:w-px before:bg-input"
            aria-label="Byt tenta"
          >
            <CaretDownIcon />
          </Button>
        </PopoverTrigger>
      </div>
      <PopoverContent
        align={align}
        aria-label="Byt tenta"
        className="w-max max-w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-lg border bg-popover p-0 shadow-lg ring-0 dark:bg-card"
      >
        <div className="flex items-center justify-between border-b py-1.5 pr-2 pl-3">
          <span className="text-sm text-muted-foreground">
            Tentor ({sorted.length})
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="text-muted-foreground"
                aria-label="Sortera tentor"
              >
                <DirectionIcon />
                {sortBy === "date" ? "Datum" : "Godkänd"}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-48 animate-none! rounded-lg border ring-0"
            >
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
          className="max-h-[min(60dvh,var(--radix-popover-content-available-height)-3rem)] [scrollbar-width:none] overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:hidden"
        >
          <div className="grid grid-cols-[max-content_max-content_1fr_max-content_max-content] gap-x-4 p-1">
            {sorted.map((exam) => {
              const current = String(exam.id) === examId;
              return (
                <button
                  key={exam.id}
                  type="button"
                  data-current={current}
                  aria-current={current ? "page" : undefined}
                  className="col-span-full grid grid-cols-subgrid items-center rounded-md px-2 py-2 text-left text-sm whitespace-nowrap tabular-nums outline-none hover:bg-hover focus-visible:bg-hover focus-visible:ring-2 focus-visible:ring-ring"
                  onClick={() => pick(exam)}
                >
                  {current && <CheckIcon className="size-4" />}
                  <span
                    className={cn("col-start-2", current && "font-semibold")}
                  >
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
