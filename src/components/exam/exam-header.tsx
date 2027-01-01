import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeftIcon,
  ChatIcon,
  ExamIcon,
  GearIcon,
  MoonIcon,
  SunIcon,
} from "@/components/icons";
import { useTheme } from "next-themes";
import { memo, useState } from "react";
import { SettingsDialog } from "@/components/settings/settings-dialog";
import { PdfInvertButton } from "@/components/pdf/pdf-invert-button";
import { useChatStore } from "@/stores/chat";

import type { Exam } from "@/types/exam";
import { ExamPicker } from "./exam-picker";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { IconButton } from "@/components/shared/icon-button";

interface ExamHeaderProps {
  facitOpen: boolean;
  onToggleFacit: () => void;
  exams: Exam[];
  examId: string;
  courseCode: string;
  examDate: string;
  solutionPdfUrl: string | null;
}

export const ExamHeader = memo(function ExamHeader({
  facitOpen,
  onToggleFacit,
  exams,
  examId,
  courseCode,
  examDate,
  solutionPdfUrl,
}: ExamHeaderProps) {
  const navigate = useNavigate();

  return (
    <div className="flex h-11 w-full shrink-0 items-center justify-between border-b bg-background px-3 text-sm">
      <div className="flex items-center gap-2">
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
        <span className="font-semibold">{courseCode}</span>
        <span className="text-muted-foreground">/</span>
        <ExamPicker
          exams={exams}
          examId={examId}
          courseCode={courseCode}
          triggerSize="sm"
        >
          <span>{examDate}</span>
        </ExamPicker>
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          size="sm"
          variant="ghost"
          className="aria-pressed:bg-selected aria-pressed:hover:bg-selected-hover"
          aria-pressed={facitOpen}
          aria-keyshortcuts="E"
          disabled={!solutionPdfUrl}
          onClick={onToggleFacit}
        >
          <ExamIcon className="size-4" />
          Facit
          <Kbd aria-hidden className="border">
            E
          </Kbd>
        </Button>
        <ChatToggle />
        <HeaderActions />
      </div>
    </div>
  );
});

function ChatToggle() {
  const isOpen = useChatStore((s) => s.isOpen);
  const toggle = useChatStore((s) => s.toggle);

  return (
    <Button
      size="sm"
      variant="ghost"
      className="aria-pressed:bg-selected aria-pressed:hover:bg-selected-hover"
      aria-pressed={isOpen}
      aria-keyshortcuts="C"
      onClick={toggle}
    >
      <ChatIcon className="size-4" />
      Chatt
      <Kbd aria-hidden className="border">
        C
      </Kbd>
    </Button>
  );
}

function HeaderActions() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <PdfInvertButton />
      <IconButton
        size="icon"
        aria-label={dark ? "Byt till ljust tema" : "Byt till mörkt tema"}
        onClick={() => setTheme(dark ? "light" : "dark")}
      >
        {dark ? <SunIcon /> : <MoonIcon />}
      </IconButton>
      <IconButton
        size="icon"
        aria-label="Inställningar"
        aria-haspopup="dialog"
        onClick={() => setSettingsOpen(true)}
      >
        <GearIcon />
      </IconButton>
      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
