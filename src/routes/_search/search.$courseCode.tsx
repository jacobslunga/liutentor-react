import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  CaretDownIcon,
  CircleNotchIcon,
  ShuffleIcon,
  TrayIcon,
} from "@/components/icons";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { CourseExamsTable } from "@/components/course/course-exams-table";
import { CourseStatsPanel } from "@/components/course/course-stats-panel";
import { useMediaQuery } from "@/hooks/use-media-query";
import { HeaderCourseSearch } from "@/components/search/course-search";
import { ExamUploadForm } from "@/components/upload/exam-upload-form";
import { getExamPrefix } from "@/lib/exams";
import { computeCourseStats, passRateClass } from "@/lib/course-stats";
import { cn } from "@/lib/utils";
import { useSeo } from "@/hooks/use-seo";
import { courseExamsQuery } from "@/queries/exams";
import {
  sortExams,
  useExamSortPreference,
  type ExamSortBy,
  type ExamSortDirection,
} from "@/stores/exam-sort";
import { useRecentSearches } from "@/stores/recent-searches";
import type { CourseExams } from "@/types/exam";

import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CourseQuizPanel = lazy(
  () => import("@/components/quiz/course-quiz-panel"),
);

type CourseTab = "exams" | "stats" | "quiz";

export const Route = createFileRoute("/_search/search/$courseCode")({
  params: {
    parse: ({ courseCode }) => ({ courseCode: courseCode.toUpperCase() }),
    stringify: ({ courseCode }) => ({ courseCode }),
  },

  validateSearch: (
    search: Record<string, unknown>,
  ): { tab?: "stats" | "quiz" } =>
    search.tab === "quiz" || search.tab === "stats" ? { tab: search.tab } : {},
  component: CoursePage,
});

function CoursePage() {
  const { courseCode } = Route.useParams();
  const { data, isPending } = useQuery(courseExamsQuery(courseCode));
  const addRecentSearch = useRecentSearches((s) => s.add);

  const seo = useMemo(() => {
    const canonical = `https://liutentor.se/search/${courseCode}`;
    if (!data) {
      return {
        title: `${courseCode} – gamla tentor`,
        description: `Vi saknar gamla tentor för ${courseCode} vid Linköpings universitet.`,
        robots: "noindex, follow",
      };
    }
    const exams = data.exams;
    const solutions = exams.filter((exam) => exam.has_solution).length;
    const years = exams
      .map((exam) => exam.exam_date.slice(0, 4))
      .filter(Boolean)
      .sort();
    const yearText = years.length
      ? ` Tentor från ${years[0]}${years.at(-1) !== years[0] ? `–${years.at(-1)}` : ""}.`
      : "";
    const description = `${exams.length} gamla tentor${solutions ? ` varav ${solutions} med facit` : ""} för ${courseCode} – ${data.courseName} vid Linköpings universitet.${yearText}`;
    return {
      title: `${courseCode} tentor & facit – ${data.courseName}`,
      description,
      robots: exams.length ? "index, follow" : "noindex, follow",
      jsonLd: {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "Hem",
                item: "https://liutentor.se",
              },
              {
                "@type": "ListItem",
                position: 2,
                name: courseCode,
                item: canonical,
              },
            ],
          },
          {
            "@type": "Course",
            name: `${courseCode} – ${data.courseName}`,
            courseCode,
            description,
            url: canonical,
            inLanguage: "sv",
            provider: {
              "@type": "CollegeOrUniversity",
              name: "Linköpings universitet",
              url: "https://liu.se",
            },
          },
          {
            "@type": "ItemList",
            name: `Gamla tentor för ${courseCode}`,
            numberOfItems: exams.length,
            itemListElement: exams.map((exam, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: `${courseCode} ${exam.exam_name}`,
              url: `${canonical}/${exam.id}`,
            })),
          },
        ],
      },
    };
  }, [courseCode, data]);

  useSeo({ ...seo, path: `/search/${courseCode}` });
  const isMobile = useMediaQuery("(max-width: 767px)");

  useEffect(() => {
    addRecentSearch(courseCode);
  }, [courseCode, addRecentSearch]);

  return (
    <div className="container mx-auto max-w-4xl px-4 pt-2 pb-8 md:px-8 md:py-8">
      {isMobile && (
        <div className="sticky top-0 z-30 mb-4 h-12 bg-background pt-2">
          <HeaderCourseSearch className="mx-auto w-full max-w-xl" />
        </div>
      )}

      {isPending ? (
        <div className="flex min-h-[60vh] items-center justify-center">
          <CircleNotchIcon className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : data ? (
        <CourseContent key={courseCode} courseCode={courseCode} course={data} />
      ) : (
        <NoExams courseCode={courseCode} />
      )}
    </div>
  );
}

function NoExams({ courseCode }: { courseCode: string }) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-2xl flex-col items-center justify-center gap-8 py-8">
      <div className="max-w-xl text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-md bg-muted">
          <TrayIcon className="size-6 text-muted-foreground" />
        </div>
        <h1 className="text-2xl font-medium">
          Vi saknar tentor för {courseCode}
        </h1>
        <p className="mt-2 text-muted-foreground">
          Har du en gammal tenta eller ett facit? Ladda upp den här så blir
          nästa student som söker på {courseCode} hjälpt direkt.
        </p>
      </div>
      <ExamUploadForm initialCourseCode={courseCode} fixedCourseCode />
    </div>
  );
}

function CourseContent({
  courseCode,
  course,
}: {
  courseCode: string;
  course: CourseExams;
}) {
  const { tab } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const activeTab: CourseTab = tab ?? "exams";
  const sort = useExamSortPreference("course-page");

  const exams = course.exams;
  const { overallPassRate } = useMemo(() => computeCourseStats(exams), [exams]);
  const avgPassRate =
    overallPassRate === undefined ? null : Math.round(overallPassRate);
  const examsWithSolutions = exams.filter((e) => e.has_solution).length;

  function setTab(value: string) {
    if (value !== "exams" && value !== "stats" && value !== "quiz") return;
    void navigate({
      search: value === "exams" ? {} : { tab: value },
      replace: true,
    });
  }

  const [activeFilters, setActiveFilters] = useState(() => new Set<string>());
  const prefixes = useMemo(
    () => [...new Set(exams.map(getExamPrefix).filter(Boolean))],
    [exams],
  );

  const visibleExams = useMemo(() => {
    const sorted = sortExams(exams, sort.sortBy, sort.sortDirection);
    return activeFilters.size
      ? sorted.filter((e) => activeFilters.has(getExamPrefix(e)))
      : sorted;
  }, [exams, sort.sortBy, sort.sortDirection, activeFilters]);

  function toggleFilter(prefix: string) {
    setActiveFilters((current) => {
      const next = new Set(current);
      if (next.has(prefix)) next.delete(prefix);
      else next.add(prefix);
      return next;
    });
  }

  function openRandomExam() {
    const exam = visibleExams[Math.floor(Math.random() * visibleExams.length)];
    if (!exam) return;
    void navigate({
      to: "/search/$courseCode/$examId",
      params: { courseCode, examId: String(exam.id) },
    });
  }

  return (
    <div className="flex w-full flex-col">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-2xl leading-tight font-semibold wrap-break-word md:text-3xl">
            {course.courseName}
          </h1>
          <span className="text-muted-foreground">{courseCode}</span>
        </div>

        <p className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">{exams.length}</span>{" "}
            tentor
          </span>
          <Dot />
          <span>
            <span className="font-medium text-foreground">
              {examsWithSolutions}
            </span>{" "}
            med facit
          </span>
          {avgPassRate !== null && (
            <>
              <Dot />
              <span>
                <span className={cn("font-medium", passRateClass(avgPassRate))}>
                  {avgPassRate}%
                </span>{" "}
                godkända i snitt
              </span>
            </>
          )}
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={setTab} className="pt-4 md:pt-5">
        <div
          className={cn(
            STICKY_BAR,
            "flex flex-wrap items-center justify-between gap-2 py-2",
          )}
        >
          <TabsList aria-label="Kursvy">
            <TabsTrigger value="exams">Tentor</TabsTrigger>
            <TabsTrigger value="stats">Statistik</TabsTrigger>
            <TabsTrigger value="quiz">Quiz</TabsTrigger>
          </TabsList>
          {activeTab === "exams" && (
            <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
              <Button
                variant="secondary"
                disabled={!visibleExams.length}
                onClick={openRandomExam}
              >
                <ShuffleIcon />
                Slumpa tenta
              </Button>
              <SortMenu {...sort} />
            </div>
          )}
        </div>

        <TabsContent value="exams">
          <CourseExamsTable
            courseCode={courseCode}
            visibleExams={visibleExams}
            prefixes={prefixes}
            activeFilters={activeFilters}
            onToggleFilter={toggleFilter}
          />
        </TabsContent>
        <TabsContent value="stats">
          <CourseStatsPanel exams={exams} />
        </TabsContent>
        <TabsContent value="quiz">
          <Suspense
            fallback={
              <div className="flex min-h-40 items-center justify-center">
                <CircleNotchIcon className="size-6 animate-spin text-muted-foreground" />
              </div>
            }
          >
            <CourseQuizPanel courseCode={courseCode} exams={exams} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

const STICKY_BAR = "sticky top-12 z-20 bg-background md:top-0";

function Dot() {
  return (
    <span aria-hidden className="font-semibold">
      ·
    </span>
  );
}

function SortMenu({
  sortBy,
  sortDirection,
  setSortBy,
  setSortDirection,
}: {
  sortBy: ExamSortBy;
  sortDirection: ExamSortDirection;
  setSortBy: (value: ExamSortBy) => void;
  setSortDirection: (value: ExamSortDirection) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" aria-label="Sortera tentor">
          {sortBy === "date" ? "Datum" : "Godkänd"}
          <CaretDownIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel>Sortera efter</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sortBy}
          onValueChange={(value) => setSortBy(value as ExamSortBy)}
        >
          <DropdownMenuRadioItem value="date">Datum</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="pass-rate">
            Godkänd
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Ordning</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={sortDirection}
          onValueChange={(value) =>
            setSortDirection(value as ExamSortDirection)
          }
        >
          <DropdownMenuRadioItem value="desc">Fallande</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="asc">Stigande</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
