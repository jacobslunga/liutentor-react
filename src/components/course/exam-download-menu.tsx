import { useQueryClient } from "@tanstack/react-query";
import {
  BookOpenCheckIcon,
  DownloadIcon,
  FileArchiveIcon,
  FileTextIcon,
  LoaderCircleIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
} from "@/components/ui/dropdown-menu";
import { downloadExams, type DownloadKind } from "@/lib/download";
import { examDetailQuery } from "@/queries/exams";
import type { Exam } from "@/types/exam";

export function ExamDownloadMenu({
  courseCode,
  exams,
  bulk = false,
}: {
  courseCode: string;
  exams: Exam[];
  bulk?: boolean;
}) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const solutions = exams.filter((e) => e.has_solution);
  const multiple = exams.length > 1;

  async function download(kind: DownloadKind) {
    setBusy(true);
    try {
      await downloadExams(courseCode, exams, kind, (id) =>
        client.fetchQuery(examDetailQuery(id)),
      );
    } finally {
      setBusy(false);
    }
  }
  function start(kind: DownloadKind) {
    toast.promise(download(kind), {
      loading: "Förbereder nedladdning…",
      success: "Nedladdningen har startat",
      error: "Kunde inte ladda ned filerna. Försök igen.",
    });
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant={bulk ? "default" : "ghost"}
          size={bulk ? "default" : "icon-lg"}
          disabled={busy || !exams.length}
          aria-label={
            bulk ? "Ladda ned valda tentor" : `Ladda ned ${exams[0].exam_name}`
          }
          className={
            bulk ? undefined : "relative justify-self-end text-muted-foreground"
          }
        >
          {busy ? (
            <LoaderCircleIcon className="animate-spin" />
          ) : (
            <DownloadIcon />
          )}
          {bulk && "Ladda ned"}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuLabel>Ladda ned</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => start("exam")}>
          <FileTextIcon />
          {multiple ? `Tentor (${exams.length})` : "Tenta"}
          {multiple && <DropdownMenuShortcut>.zip</DropdownMenuShortcut>}
        </DropdownMenuItem>
        {solutions.length > 0 && (
          <>
            <DropdownMenuItem onSelect={() => start("solution")}>
              <BookOpenCheckIcon />
              {multiple ? `Facit (${solutions.length})` : "Facit"}
              {solutions.length > 1 && (
                <DropdownMenuShortcut>.zip</DropdownMenuShortcut>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => start("both")}>
              <FileArchiveIcon />
              {multiple
                ? `${exams.length} tentor och ${solutions.length} facit`
                : "Tenta och facit"}
              <DropdownMenuShortcut>.zip</DropdownMenuShortcut>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
