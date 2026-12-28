import { lazy, Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { courseFileUrl } from "@/lib/study-courses";

const PdfRenderer = lazy(async () => ({
  default: (await import("@/components/pdf/pdf-renderer")).PdfRenderer,
}));

export type PreviewFile = {
  title: string;
  id: string;
  column: "id" | "openai_file_id";
  page?: number;
};

export function CourseFilePreview({
  file,
  onClose,
}: {
  file: PreviewFile | null;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={!!file}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="top-0 right-0 left-auto h-dvh max-w-full translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)] gap-0 rounded-none p-0 motion-safe:data-[state=closed]:animate-out motion-safe:data-[state=closed]:duration-200 motion-safe:data-[state=closed]:slide-out-to-right motion-safe:data-[state=open]:animate-in motion-safe:data-[state=open]:duration-300 motion-safe:data-[state=open]:slide-in-from-right sm:max-w-[min(90vw,52rem)] lg:max-w-[55vw]"
      >
        <DialogTitle className="truncate border-b py-4 pr-14 pl-4 text-sm">
          {file?.title}
        </DialogTitle>
        {file && <PreviewBody key={file.id} file={file} />}
      </DialogContent>
    </Dialog>
  );
}

function PreviewBody({ file }: { file: PreviewFile }) {
  const [failed, setFailed] = useState(false);
  const { data: url, isPending } = useQuery({
    queryKey: ["course-file-preview", file.column, file.id],
    queryFn: () => courseFileUrl(file.id, file.column),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const image = /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.title);
  return (
    <div className="grid min-h-0 min-w-0 place-items-center overflow-hidden bg-background">
      {isPending ? (
        <Spinner />
      ) : !url || failed ? (
        <p role="alert">Kunde inte visa filen.</p>
      ) : image ? (
        <img
          src={url}
          alt={file.title}
          className="size-full min-h-0 object-contain"
          onError={() => setFailed(true)}
        />
      ) : (
        <Suspense fallback={<Spinner />}>
          <PdfRenderer pdfUrl={url} initialPage={file.page} />
        </Suspense>
      )}
    </div>
  );
}
