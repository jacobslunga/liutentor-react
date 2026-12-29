import { queryOptions } from "@tanstack/react-query";
import { courseFileUrl } from "@/lib/study-courses";

export type PdfSource =
  | { pdfUrl: string }
  | {
      courseFile: { id: string; column: "id" | "openai_file_id" };
      userId: string;
    };

export function pdfQuery(source: PdfSource) {
  return queryOptions({
    queryKey:
      "pdfUrl" in source
        ? ["exam-pdf", source.pdfUrl]
        : [
            "course-pdf",
            source.userId,
            source.courseFile.column,
            source.courseFile.id,
          ],
    queryFn: async () => {
      const url =
        "pdfUrl" in source
          ? source.pdfUrl
          : await courseFileUrl(source.courseFile.id, source.courseFile.column);
      if (!url) throw new Error("Missing PDF URL");
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(`PDF request failed (${response.status})`);
      return response.arrayBuffer();
    },
    staleTime: Infinity,
    gcTime: 5 * 60_000,
    retry: false,
  });
}
