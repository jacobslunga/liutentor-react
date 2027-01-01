import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  ChatIcon,
  DotsThreeIcon,
  ExamIcon,
  FileTextIcon,
  FileZipIcon,
  GearIcon,
} from "@/components/icons";
import { memo, useState } from "react";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { downloadBoth, downloadFile } from "@/lib/download";
import { useChatStore } from "@/stores/chat";

import type { Exam } from "@/types/exam";
import { ExamPicker } from "./exam-picker";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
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

interface ExamHeaderProps {
  facitOpen: boolean;
  onToggleFacit: () => void;
  exams: Exam[];
  examId: string;
  courseCode: string;
  examPdfUrl: string;
  examDate: string;
  solutionPdfUrl: string | null;
}

export const ExamHeader = memo(function ExamHeader({
  facitOpen,
  onToggleFacit,
  exams,
  examId,
  courseCode,
  examPdfUrl,
  examDate,
  solutionPdfUrl,
}: ExamHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="flex h-10 w-full shrink-0 items-center justify-between border-b bg-background px-2 text-xs">
      <div className="flex items-center gap-1.5">
        <IconButton
          variant="ghost"
          size="icon-xs"
          aria-label="Tillbaka till kursen"
          onClick={() =>
            void navigate({ to: "/search/$courseCode", params: { courseCode } })
          }
        >
          <ArrowLeftIcon />
        </IconButton>
        <span className="font-medium">{courseCode}</span>
        <span className="text-muted-foreground">/</span>
        <ExamPicker
          exams={exams}
          examId={examId}
          courseCode={courseCode}
          triggerSize="xs"
        >
          <span>{examDate}</span>
        </ExamPicker>
      </div>

      <div className="flex items-center gap-1">
        <Button
          size="xs"
          variant="ghost"
          className="aria-pressed:bg-selected aria-pressed:hover:bg-selected-hover"
          aria-pressed={facitOpen}
          aria-keyshortcuts="E"
          disabled={!solutionPdfUrl}
          onClick={onToggleFacit}
        >
          <ExamIcon />
          Facit
          <Kbd aria-hidden className="border">
            E
          </Kbd>
        </Button>
        <ChatToggle />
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
    <Button
      size="xs"
      variant="ghost"
      className="aria-pressed:bg-selected aria-pressed:hover:bg-selected-hover"
      aria-pressed={isOpen}
      aria-keyshortcuts="C"
      onClick={toggle}
    >
      <ChatIcon />
      Chatt
      <Kbd aria-hidden className="border">
        C
      </Kbd>
    </Button>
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
          <Button variant="ghost" size="icon-xs" aria-label="Fler alternativ">
            <DotsThreeIcon />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
            <GearIcon />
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
            <ExamIcon />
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
            <FileZipIcon />
            Tenta och facit
            <DropdownMenuShortcut>.zip</DropdownMenuShortcut>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
