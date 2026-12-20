import type { Exam, ExamDetail } from "@/types/exam";
import { toast } from "sonner";

function saveBlob(blob: Blob, filename: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function fetchBytes(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}

async function savePdf(url: string, filename: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  saveBlob(await res.blob(), filename);
}
export async function downloadFile(url: string, filename: string) {
  try {
    await savePdf(url, filename);
  } catch {
    window.open(url, "_blank");
  }
}

export async function downloadZip(
  files: { url: string; filename: string }[],
  zipName: string,
) {
  const { zipSync } = await import("fflate");
  const contents: Record<string, Uint8Array> = {};
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(
      files.slice(i, i + 4).map(async ({ filename, url }) => {
        contents[filename] = await fetchBytes(url);
      }),
    );
  }
  const zipped = zipSync(contents, { level: 0 });
  saveBlob(new Blob([zipped], { type: "application/zip" }), zipName);
}

export function examFileNames(courseCode: string, examDate: string) {
  const base = `${courseCode}_${examDate}`;
  return {
    exam: `${base}_EXAM.pdf`,
    solution: `${base}_SOLUTION.pdf`,
    zip: `${base}.zip`,
  };
}

export function downloadBoth(
  courseCode: string,
  examDate: string,
  examPdfUrl: string,
  solutionPdfUrl: string,
) {
  const names = examFileNames(courseCode, examDate);
  toast.promise(
    downloadZip(
      [
        { url: examPdfUrl, filename: names.exam },
        { url: solutionPdfUrl, filename: names.solution },
      ],
      names.zip,
    ),
    {
      loading: "Packar tenta och facit...",
      success: "Zip-filen laddas ned",
      error: "Kunde inte skapa zip-filen.",
    },
  );
}

export type DownloadKind = "exam" | "solution" | "both";
export async function downloadExams(
  courseCode: string,
  exams: Exam[],
  kind: DownloadKind,
  getDetail: (id: number) => Promise<ExamDetail>,
) {
  const files: { url: string; filename: string }[] = [];
  const targets =
    kind === "solution" ? exams.filter((e) => e.has_solution) : exams;
  for (const exam of targets) {
    const includeSolution = kind !== "exam" && exam.has_solution;
    const detail =
      includeSolution || !exam.pdf_url ? await getDetail(exam.id) : null;
    const duplicate = targets.some(
      (other) => other.id !== exam.id && other.exam_date === exam.exam_date,
    );
    const names = examFileNames(
      courseCode,
      duplicate ? `${exam.exam_date}_${exam.id}` : exam.exam_date,
    );
    if (kind !== "solution")
      files.push({
        url: detail?.exam.pdf_url || exam.pdf_url,
        filename: names.exam,
      });
    if (includeSolution) {
      if (!detail?.solution?.pdf_url) throw new Error("Missing solution");
      files.push({
        url: detail.solution.pdf_url,
        filename: names.solution,
      });
    }
  }
  if (files.length === 1) await savePdf(files[0].url, files[0].filename);
  else
    await downloadZip(
      files,
      exams.length > 1
        ? `${courseCode}.zip`
        : examFileNames(courseCode, exams[0].exam_date).zip,
    );
}
