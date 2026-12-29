import { useUser } from "@/stores/auth";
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
        className="h-[calc(100dvh-1rem)] max-w-[calc(100%-1rem)] grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-xl p-0 shadow-xl sm:h-[92dvh] sm:max-w-[min(92vw,90rem)]"
      >
        <DialogTitle className="flex h-12 items-center border-b pr-14 pl-4 text-sm">
          <span className="truncate" title={file?.title}>
            {file?.title}
          </span>
        </DialogTitle>
        {file && <PreviewBody key={file.id} file={file} />}
      </DialogContent>
    </Dialog>
  );
}

function PreviewBody({ file }: { file: PreviewFile }) {
  const user = useUser();
  const image = /\.(png|jpe?g|webp|gif|avif|bmp)$/i.test(file.title);
  const [failed, setFailed] = useState(false);
  const { data: url, isPending } = useQuery({
    queryKey: ["course-file-preview", user?.id, file.column, file.id],
    queryFn: () => courseFileUrl(file.id, file.column),
    enabled: image && !!user,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  return (
    <div className="grid min-h-0 min-w-0 place-items-center overflow-hidden bg-background">
      {!user ? (
        <Spinner />
      ) : !image ? (
        <Suspense fallback={<Spinner />}>
          <PdfRenderer
            courseFile={file}
            userId={user.id}
            initialPage={file.page}
          />
        </Suspense>
      ) : isPending ? (
        <Spinner />
      ) : !url || failed ? (
        <p role="alert">Kunde inte visa filen.</p>
      ) : (
        <img
          src={url}
          alt={file.title}
          className="size-full min-h-0 object-contain"
          onError={() => setFailed(true)}
        />
      )}
    </div>
  );
}
