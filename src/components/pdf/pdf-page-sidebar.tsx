import { useDocumentState } from "@embedpdf/core/react";
import { RenderLayer } from "@embedpdf/plugin-render/react";
import { useScroll } from "@embedpdf/plugin-scroll/react";
import { useInView } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { SidebarSimpleIcon } from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import { cn } from "@/lib/utils";

export function PdfPageSidebar({
  documentId,
  isMobile,
}: {
  documentId: string;
  isMobile: boolean;
}) {
  const [open, setOpen] = useState(!isMobile);
  const {
    state: { currentPage },
  } = useScroll(documentId);
  const totalPages = useDocumentState(documentId)?.document?.pages.length ?? 0;
  return (
    <nav
      aria-label="PDF-sidor"
      className={cn(
        "z-40 flex shrink-0 flex-col bg-popover",
        open ? "w-44 border-r" : "w-11",
        isMobile && "absolute top-0 left-0 shadow-lg",
        isMobile && open && "bottom-0",
      )}
    >
      <div className="flex items-center gap-2 p-1.5">
        <IconButton
          size="icon-sm"
          aria-label={open ? "Dölj sidor" : "Visa sidor"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <SidebarSimpleIcon />
        </IconButton>
        {open && (
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            Sida {currentPage} av {totalPages}
          </span>
        )}
      </div>
      {open && (
        <PageThumbnails
          documentId={documentId}
          onSelect={isMobile ? () => setOpen(false) : undefined}
        />
      )}
    </nav>
  );
}
export function PageThumbnails({
  documentId,
  onSelect,
}: {
  documentId: string;
  onSelect?: () => void;
}) {
  const totalPages = useDocumentState(documentId)?.document?.pages.length ?? 0;
  const {
    state: { currentPage },
    provides: scroll,
  } = useScroll(documentId);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    list.current?.children[currentPage - 1]?.scrollIntoView({
      block: "nearest",
    });
  }, [currentPage, totalPages]);

  return (
    <div
      ref={list}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3"
    >
      {Array.from({ length: totalPages }, (_, index) => (
        <button
          key={index}
          type="button"
          aria-label={`Sida ${index + 1}`}
          aria-current={currentPage === index + 1 ? "page" : undefined}
          className="mb-1 flex w-full flex-col items-center gap-1 rounded-md p-2 text-xs tabular-nums hover:bg-hover aria-[current=page]:bg-selected aria-[current=page]:hover:bg-selected-hover"
          onClick={() => {
            scroll?.scrollToPage({
              pageNumber: index + 1,
              behavior: "instant",
            });
            onSelect?.();
          }}
        >
          <Thumbnail documentId={documentId} index={index} />
          {index + 1}
        </button>
      ))}
    </div>
  );
}
function Thumbnail({
  documentId,
  index,
}: {
  documentId: string;
  index: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref);
  const size = useDocumentState(documentId)?.document?.pages[index]?.size;
  return (
    <span
      ref={ref}
      aria-hidden
      className="relative block w-full max-w-30 overflow-hidden shadow-sm"
      style={{ aspectRatio: size ? size.width / size.height : 0.707 }}
    >
      {visible && (
        <RenderLayer
          documentId={documentId}
          pageIndex={index}
          scale={0.65}
          dpr={1}
          className="pdf-render-surface"
          style={{ width: "100%", height: "100%", objectFit: "contain" }}
        />
      )}
    </span>
  );
}
