import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  BookOpenCheckIcon,
  EllipsisIcon,
  SettingsIcon,
  FileArchiveIcon,
  FileTextIcon,
} from "lucide-react";
import { memo, useState } from "react";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { downloadBoth, downloadFile } from "@/lib/download";
import { useChatStore } from "@/stores/chat";
import { useSettingsStore } from "@/stores/settings";
import type { Exam } from "@/types/exam";
import { ExamPicker } from "./exam-picker";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/shared/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SegmentedControl } from "@/components/shared/segmented-control";

interface ExamHeaderProps {
  exams: Exam[];
  examId: string;
  courseCode: string;
  examPdfUrl: string;
  examDate: string;
  solutionPdfUrl: string | null;
}

export const ExamHeader = memo(function ExamHeader({
  exams,
  examId,
  courseCode,
  examPdfUrl,
  examDate,
  solutionPdfUrl,
}: ExamHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="viewer-header exam-header relative isolate flex h-12 w-full items-center justify-between px-4">
      <div className="pointer-events-auto flex flex-row items-center justify-center gap-2">
        <IconButton
          variant="ghost"
          size="icon"
          aria-label="Tillbaka till kursen"
          onClick={() =>
            void navigate({ to: "/search/$courseCode", params: { courseCode } })
          }
        >
          <ArrowLeftIcon />
        </IconButton>
        <ExamPicker
          exams={exams}
          examId={examId}
          courseCode={courseCode}
          triggerSize="default"
          triggerClassName="border-transparent bg-transparent hover:bg-accent"
        >
          <span className="font-medium">{examDate}</span>
        </ExamPicker>
      </div>

      <div className="pointer-events-auto flex items-center gap-1.5">
        <ChatToggle />
        <LayoutTabs />
        <HeaderActions
          courseCode={courseCode}
          examDate={examDate}
          examPdfUrl={examPdfUrl}
          solutionPdfUrl={solutionPdfUrl}
        />
      </div>
    </div>
  );
});

function ChatToggle() {
  const isOpen = useChatStore((s) => s.isOpen);
  const toggle = useChatStore((s) => s.toggle);

  return (
    <Button size="default" onClick={toggle}>
      {isOpen ? "Stäng" : "Chatt"}
    </Button>
  );
}

const LAYOUT_TABS = [
  { value: "exam-with-facit", label: "Tenta och facit" },
  { value: "exam-only", label: "Endast tenta" },
] as const;

function LayoutTabs() {
  const layoutMode = useSettingsStore((s) => s.layoutMode);
  const setLayoutMode = useSettingsStore((s) => s.setLayoutMode);
  const closeChat = useChatStore((s) => s.close);

  return (
    <SegmentedControl
      aria-label="Layout"
      className="h-8 [&_button]:px-3 [&_button]:text-sm"
      value={layoutMode}
      onValueChange={(value) => {
        setLayoutMode(value);
        closeChat();
      }}
      options={[...LAYOUT_TABS]}
    />
  );
}

function HeaderActions({
  courseCode,
  examDate,
  examPdfUrl,
  solutionPdfUrl,
}: {
  courseCode: string;
  examDate: string;
  examPdfUrl: string;
  solutionPdfUrl: string | null;
}) {
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Fler alternativ">
            <EllipsisIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
            <SettingsIcon />
            Inställningar
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Ladda ned</DropdownMenuLabel>
          <DropdownMenuItem
            onSelect={() =>
              void downloadFile(
                examPdfUrl,
                `${courseCode}_${examDate}_EXAM.pdf`,
              )
            }
          >
            <FileTextIcon />
            Tenta
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={!solutionPdfUrl}
            onSelect={() =>
              solutionPdfUrl &&
              void downloadFile(
                solutionPdfUrl,
                `${courseCode}_${examDate}_SOLUTION.pdf`,
              )
            }
          >
            <BookOpenCheckIcon />
            Facit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={!solutionPdfUrl}
            onSelect={() =>
              solutionPdfUrl &&
              downloadBoth(courseCode, examDate, examPdfUrl, solutionPdfUrl)
            }
          >
            <FileArchiveIcon />
            Tenta och facit
            <DropdownMenuShortcut>.zip</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
