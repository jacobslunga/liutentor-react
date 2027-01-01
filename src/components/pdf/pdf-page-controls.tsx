import { useDocumentState } from "@embedpdf/core/react";
import { useRotate } from "@embedpdf/plugin-rotate/react";
import { useZoom, ZoomMode } from "@embedpdf/plugin-zoom/react";
import { useScroll } from "@embedpdf/plugin-scroll/react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import {
  CaretLeftIcon,
  CaretRightIcon,
  CaretDownIcon,
  DownloadSimpleIcon,
  SidebarSimpleIcon,
  ArrowClockwiseIcon,
  MinusIcon,
  PlusIcon,
} from "@/components/icons";
import { useContext, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { ResetZoomContext, useLiveZoomScale } from "./pdf-zoom-context";
import { IconButton } from "@/components/shared/icon-button";
import { PdfInvertButton } from "./pdf-invert-button";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 10;
const EPSILON = 0.001;

export function PdfPageControls({
  sidebarSide,
  isMobile,
  documentId,
  onDownload,
  sidebarOpen,
  sidebarId,
  onToggleSidebar,
}: {
  isMobile: boolean;
  sidebarOpen: boolean;
  sidebarSide: "left" | "right";
  sidebarId: string;
  onToggleSidebar: () => void;
  documentId: string;
  onDownload?: () => void;
}) {
  const { state, provides: zoom } = useZoom(documentId);
  const { provides: rotate } = useRotate(documentId);
  const resetZoom = useContext(ResetZoomContext);
  const currentZoom = state.currentZoomLevel ?? 1;
  const canZoomIn = currentZoom < MAX_ZOOM - EPSILON;
  const canZoomOut = currentZoom > MIN_ZOOM + EPSILON;
  const sidebarToggle = onDownload && (
    <IconButton
      size="icon-sm"
      aria-label={sidebarOpen ? "Dölj miniatyrer" : "Visa miniatyrer"}
      aria-expanded={sidebarOpen}
      aria-controls={sidebarId}
      className="aria-expanded:bg-selected"
      onClick={onToggleSidebar}
    >
      <SidebarSimpleIcon
        className={sidebarSide === "right" ? "-scale-x-100" : undefined}
      />
    </IconButton>
  );
  return (
    <div
      className={cn(
        "@container shrink-0 bg-pdf-toolbar",
        isMobile
          ? "order-last border-t pb-[env(safe-area-inset-bottom,0px)]"
          : "border-b",
      )}
    >
      <div
        role="group"
        aria-label="PDF-verktyg"
        className={cn(
          "flex items-center justify-between gap-1 tabular-nums @lg:grid @lg:grid-cols-[1fr_auto_1fr]",
          isMobile
            ? "h-12 px-1 text-xs min-[360px]:px-2 [&_button]:h-9 [&_button]:min-w-8 min-[360px]:[&_button]:min-w-9 [&_svg]:size-4"
            : "h-10 px-2 text-sm @max-lg:[&_button]:w-6 @lg:[&_button]:size-8",
        )}
      >
        <div className="flex items-center gap-0.5">
          {sidebarSide === "left" && sidebarToggle}
          <PageNavigation documentId={documentId} />
        </div>
        <div className="flex items-center gap-0.5">
          <IconButton
            variant="ghost"
            size="icon-sm"
            aria-label="Zooma ut"
            disabled={!canZoomOut}
            onClick={() => zoom?.zoomOut()}
          >
            <MinusIcon />
          </IconButton>

          <div className="flex items-center rounded-md focus-within:bg-selected hover:bg-hover">
            {!isMobile && (
              <ZoomInput
                currentZoom={currentZoom}
                onZoom={(value) => zoom?.requestZoom(value)}
              />
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size={isMobile ? "xs" : "icon-sm"}
                  className={isMobile ? "px-1 text-sm" : undefined}
                  aria-label="Välj zoomnivå"
                >
                  {isMobile ? (
                    `${Math.round(currentZoom * 100)}%`
                  ) : (
                    <CaretDownIcon />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="center">
                {onDownload && (
                  <DropdownMenuItem onSelect={() => resetZoom?.("auto")}>
                    Automatisk zoom
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => resetZoom?.("width")}>
                  Sidbredd
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => resetZoom?.("page")}>
                  Hela sidan
                </DropdownMenuItem>
                {[50, 75, 100, 125, 150, 200].map((n) => (
                  <DropdownMenuItem
                    key={n}
                    onSelect={() => zoom?.requestZoom(n / 100)}
                  >
                    {n} %
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <IconButton
            variant="ghost"
            size="icon-sm"
            aria-label="Zooma in"
            disabled={!canZoomIn}
            onClick={() => zoom?.zoomIn()}
          >
            <PlusIcon />
          </IconButton>
        </div>
        <div className="flex items-center justify-end">
          {isMobile && <PdfInvertButton />}
          <IconButton
            variant="ghost"
            size="icon-sm"
            aria-label="Rotera medurs"
            onClick={() => rotate?.rotateForward()}
          >
            <ArrowClockwiseIcon />
          </IconButton>
          {onDownload && (
            <IconButton
              size="icon-sm"
              aria-label="Ladda ned PDF"
              onClick={onDownload}
            >
              <DownloadSimpleIcon />
            </IconButton>
          )}
          {sidebarSide === "right" && sidebarToggle}
        </div>
      </div>
    </div>
  );
}
function ZoomInput({
  currentZoom,
  onZoom,
}: {
  currentZoom: number;
  onZoom: (level: number | ZoomMode) => void;
}) {
  const resetZoom = useContext(ResetZoomContext);
  const liveScale = useLiveZoomScale();

  const inputRef = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);

  const displayValue = draft ?? `${Math.round(currentZoom * liveScale * 100)}%`;

  function commit() {
    const raw = draft;
    setDraft(null);
    if (raw === null) return;

    const parsed = Number.parseFloat(raw.replace(",", ".").replace("%", ""));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      if (resetZoom) resetZoom("auto");
      else onZoom(ZoomMode.FitWidth);
      return;
    }
    onZoom(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, parsed / 100)));
  }

  return (
    <input
      ref={inputRef}
      value={displayValue}
      type="text"
      inputMode="numeric"
      aria-label="Zoomnivå i procent"
      className="w-12 rounded-md bg-transparent py-1 text-center tabular-nums transition-colors hover:bg-muted hover:text-foreground focus:bg-muted focus:text-foreground focus:outline-none @lg:w-14"
      onFocus={() => {
        setDraft(String(Math.round(currentZoom * 100)));
        requestAnimationFrame(() => inputRef.current?.select());
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") inputRef.current?.blur();
        if (e.key === "Escape") {
          e.stopPropagation();
          setDraft(null);

          requestAnimationFrame(() => inputRef.current?.blur());
        }
      }}
    />
  );
}
function PageNavigation({ documentId }: { documentId: string }) {
  const {
    state: { currentPage },
    provides: scroll,
  } = useScroll(documentId);
  const totalPages = useDocumentState(documentId)?.document?.pages.length ?? 0;
  const [draft, setDraft] = useState<string | null>(null);
  function go(pageNumber: number) {
    if (
      Number.isInteger(pageNumber) &&
      pageNumber >= 1 &&
      pageNumber <= totalPages
    )
      scroll?.scrollToPage({ pageNumber, behavior: "instant" });
  }
  return (
    <div className="flex items-center gap-0.5">
      <IconButton
        size="icon-sm"
        aria-label="Föregående sida"
        disabled={currentPage <= 1}
        onClick={() => go(currentPage - 1)}
      >
        <CaretLeftIcon />
      </IconButton>
      <input
        aria-label="Sidnummer"
        inputMode="numeric"
        className="h-8 w-8 rounded border bg-background text-center text-base lg:h-7 lg:w-9 lg:text-sm"
        value={draft ?? currentPage}
        onChange={(e) => setDraft(e.target.value)}
        onFocus={(e) => e.target.select()}
        onBlur={() => {
          if (draft !== null) go(Number(draft));
          setDraft(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.stopPropagation();
            setDraft(null);
            const input = e.currentTarget;
            requestAnimationFrame(() => input.blur());
          }
        }}
      />
      <span className="mx-1 whitespace-nowrap text-muted-foreground lg:@max-sm:sr-only">
        av {totalPages}
      </span>
      <IconButton
        size="icon-sm"
        aria-label="Nästa sida"
        disabled={currentPage >= totalPages}
        onClick={() => go(currentPage + 1)}
      >
        <CaretRightIcon />
      </IconButton>
    </div>
  );
}
