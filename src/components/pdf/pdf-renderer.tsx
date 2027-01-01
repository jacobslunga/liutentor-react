import { useQuery } from "@tanstack/react-query";
import { pdfQuery, type PdfSource } from "@/queries/pdf";
import { createPluginRegistration } from "@embedpdf/core";
import { EmbedPDF, useDocumentState } from "@embedpdf/core/react";
import { usePdfiumEngine } from "@embedpdf/engines/react";
import {
  DocumentContent,
  DocumentManagerPluginPackage,
} from "@embedpdf/plugin-document-manager/react";
import {
  InteractionManagerPluginPackage,
  PagePointerProvider,
} from "@embedpdf/plugin-interaction-manager/react";
import {
  RenderLayer,
  RenderPluginPackage,
} from "@embedpdf/plugin-render/react";
import { Rotate, RotatePluginPackage } from "@embedpdf/plugin-rotate/react";
import type { PageLayout } from "@embedpdf/plugin-scroll";
import { Scroller, ScrollPluginPackage } from "@embedpdf/plugin-scroll/react";
import {
  SelectionLayer,
  SelectionPluginPackage,
} from "@embedpdf/plugin-selection/react";
import {
  Viewport,
  ViewportPluginPackage,
} from "@embedpdf/plugin-viewport/react";
import {
  ZoomGestureWrapper,
  ZoomMode,
  ZoomPluginPackage,
} from "@embedpdf/plugin-zoom/react";
import { CircleNotchIcon } from "@/components/icons";
import {
  Activity,
  memo,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useMemo,
  useState,
} from "react";
import { useLatest } from "@/hooks/use-latest";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { usePageLoadingTask } from "@/stores/page-loading";
import { PdfCopyShortcut } from "./pdf-copy-shortcut";
import { PdfPageControls } from "./pdf-page-controls";
import {
  MAX_EXAM_ONLY_PAGE_WIDTH,
  previewPdfResize,
} from "./pdf-panel-transition";
import { PdfScrollbars } from "./pdf-scrollbars";
import { PdfSelectionMenu } from "./pdf-selection-menu";
import { PdfWheelZoom } from "./pdf-wheel-zoom";
import { createLiveZoomStore, LiveZoomContext } from "./pdf-zoom-context";
import { PdfZoomController } from "./pdf-zoom-controller";
import { PdfPageSidebar, PageThumbnails } from "./pdf-page-sidebar";
import "./pdf.css";

import { useSettingsStore } from "@/stores/settings";
import { downloadFile } from "@/lib/download";

export type PdfRendererProps = PdfSource & {
  initialPage?: number;
  examFileName?: string;
  sidebarSide?: "left" | "right";
  explainEnabled?: boolean;
  onExplain?: (text: string, page: number) => void;
};

const MOBILE_QUERY = "(max-width: 1023px)";

function Spinner() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <CircleNotchIcon className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}

function PageLoadingTask({ pending }: { pending: boolean }) {
  usePageLoadingTask(pending);
  return null;
}

export const PdfRenderer = memo(function PdfRenderer({
  examFileName,
  sidebarSide = "left",
  explainEnabled = false,
  onExplain,
  initialPage,
  ...source
}: PdfRendererProps) {
  const { engine, isLoading } = usePdfiumEngine();
  const { data: pdf, isPending, isError, refetch } = useQuery(pdfQuery(source));
  usePageLoadingTask(!isError && (isPending || isLoading || !engine));

  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [liveZoom] = useState(createLiveZoomStore);
  const invertPdf = useSettingsStore((s) => s.invertPdf);
  const maxPageWidth = examFileName ? MAX_EXAM_ONLY_PAGE_WIDTH : null;
  const preview = "courseFile" in source;
  const [initialZoom] = useState(() => {
    if (preview) return ZoomMode.FitPage;
    const preference = examFileName && useSettingsStore.getState().pdfZoom;
    if (preference === "page") return ZoomMode.FitPage;
    if (preference === "100") return 1;
    return ZoomMode.FitWidth;
  });
  const plugins = useMemo(
    () => [
      createPluginRegistration(DocumentManagerPluginPackage, {
        // PDFium can transfer the buffer to its worker. Keep the cached original intact.
        initialDocuments: pdf
          ? [{ buffer: pdf.slice(0), name: "document.pdf" }]
          : [],
      }),
      createPluginRegistration(
        ViewportPluginPackage,
        examFileName ? { viewportGap: 16 } : {},
      ),
      // Keep one adjacent page ready in each direction at high zoom.
      createPluginRegistration(ScrollPluginPackage, {
        defaultBufferSize: 1,
        ...(examFileName ? { defaultPageGap: 14 } : {}),
      }),
      createPluginRegistration(RenderPluginPackage),
      createPluginRegistration(RotatePluginPackage),
      createPluginRegistration(ZoomPluginPackage, {
        defaultZoomLevel: initialZoom,
      }),
      createPluginRegistration(InteractionManagerPluginPackage),
      createPluginRegistration(SelectionPluginPackage, {
        toleranceFactor: 2.0,
        minSelectionDragDistance: 5,
      }),
    ],
    [pdf, initialZoom, examFileName],
  );

  const onExplainRef = useLatest(onExplain);
  const explain = useCallback(
    (text: string, page: number) => onExplainRef.current?.(text, page),
    [onExplainRef],
  );

  return (
    <div
      data-invert-pdf={invertPdf}
      className="group/pdf relative isolate h-full w-full overflow-hidden bg-background"
    >
      {isError ? (
        <div
          role="alert"
          className="flex h-full flex-col items-center justify-center gap-2 text-sm"
        >
          Kunde inte läsa in PDF-filen.
          <button className="underline" onClick={() => void refetch()}>
            Försök igen
          </button>
        </div>
      ) : isLoading || !engine || !pdf ? (
        <Spinner />
      ) : (
        <LiveZoomContext.Provider value={liveZoom}>
          <EmbedPDF engine={engine} plugins={plugins}>
            {({ activeDocumentId }) =>
              activeDocumentId && (
                <div className="flex size-full">
                  {preview && (
                    <PdfPageSidebar
                      documentId={activeDocumentId}
                      isMobile={isMobile}
                    />
                  )}
                  <div className="relative min-w-0 flex-1">
                    <PdfDocument
                      sidebarSide={sidebarSide}
                      onDownload={
                        examFileName && "pdfUrl" in source
                          ? () => void downloadFile(source.pdfUrl, examFileName)
                          : undefined
                      }
                      positionKey={
                        "pdfUrl" in source
                          ? `pdf-position:${source.pdfUrl}`
                          : undefined
                      }
                      fitPage={preview}
                      initialPage={initialPage}
                      documentId={activeDocumentId}
                      isMobile={isMobile}
                      maxPageWidth={maxPageWidth}
                      onExplain={explainEnabled ? explain : undefined}
                    />
                  </div>
                </div>
              )
            }
          </EmbedPDF>
        </LiveZoomContext.Provider>
      )}
    </div>
  );
});

interface PdfDocumentProps {
  sidebarSide: "left" | "right";
  onDownload?: () => void;
  positionKey?: string;
  fitPage: boolean;
  initialPage?: number;
  documentId: string;
  isMobile: boolean;
  maxPageWidth: number | null;
  onExplain?: (text: string, page: number) => void;
}

function PdfDocument({
  sidebarSide,
  onDownload,
  positionKey,
  fitPage,
  documentId,
  isMobile,
  maxPageWidth,
  initialPage,
  onExplain,
}: PdfDocumentProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarId = useId();
  const paneRef = useRef<HTMLDivElement>(null);
  const finishDrawerResize = useRef<(() => void) | undefined>(undefined);
  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (!pane || window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const finish = previewPdfResize(pane);
    finishDrawerResize.current = finish;
    if (!finish) return;
    const timeout = window.setTimeout(finish, 250);
    return () => {
      window.clearTimeout(timeout);
      finish();
    };
  }, [sidebarOpen]);
  useEffect(() => {
    if (!sidebarOpen) return;
    function dismissOutside(event: MouseEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (
        target.closest("nav")?.id === sidebarId ||
        target.closest("[aria-controls]")?.getAttribute("aria-controls") ===
          sidebarId
      )
        return;
      setSidebarOpen(false);
    }
    document.addEventListener("click", dismissOutside, true);
    return () => document.removeEventListener("click", dismissOutside, true);
  }, [sidebarOpen, sidebarId]);
  const renderPage = useCallback(
    (page: PageLayout) => (
      <PdfPage
        documentId={documentId}
        page={page}
        isMobile={isMobile}
        onExplain={onExplain}
      />
    ),
    [documentId, isMobile, onExplain],
  );

  return (
    <div className="flex size-full flex-col">
      <PdfZoomController
        paneRef={paneRef}
        positionKey={positionKey}
        fitPage={fitPage}
        initialPage={initialPage}
        documentId={documentId}
        maxPageWidth={maxPageWidth}
      >
        <PdfPageControls
          sidebarSide={sidebarSide}
          isMobile={isMobile}
          documentId={documentId}
          onDownload={onDownload}
          sidebarOpen={sidebarOpen}
          sidebarId={sidebarId}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
        />
      </PdfZoomController>

      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-pdf-canvas">
        {onDownload && (
          <nav
            id={sidebarId}
            aria-label="PDF-sidor"
            inert={!sidebarOpen}
            onTransitionEnd={(event) => {
              if (
                event.target === event.currentTarget &&
                event.propertyName === "width"
              )
                finishDrawerResize.current?.();
            }}
            className={cn(
              "relative shrink-0 overflow-clip transition-[width,visibility] duration-200 motion-reduce:transition-none",
              sidebarSide === "right" && "order-last",
              sidebarOpen ? "w-38" : "invisible w-0",
            )}
          >
            <div
              className={cn(
                "absolute inset-y-0 flex w-38 flex-col bg-muted pt-2",
                sidebarSide === "right"
                  ? "left-0 border-l"
                  : "right-0 border-r",
              )}
            >
              <Activity mode={sidebarOpen ? "visible" : "hidden"}>
                <PageThumbnails documentId={documentId} />
              </Activity>
            </div>
          </nav>
        )}
        <DocumentContent documentId={documentId}>
          {({ isLoaded, isError }) =>
            isError ? (
              <p role="alert" className="p-4">
                Kunde inte visa PDF-filen.
              </p>
            ) : (
              <>
                <PageLoadingTask pending={!isLoaded} />
                {!isLoaded ? (
                  <Spinner />
                ) : (
                  <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden">
                    <div
                      ref={paneRef}
                      className="pdf-pane relative left-1/2 h-full w-full -translate-x-1/2"
                    >
                      <Viewport
                        documentId={documentId}
                        className="pdf-viewport bg-pdf-canvas"
                      >
                        <PdfScrollbars keepCenter={maxPageWidth !== null} />
                        {isMobile ? (
                          <Scroller
                            documentId={documentId}
                            renderPage={renderPage}
                          />
                        ) : (
                          <>
                            <PdfCopyShortcut />
                            <PdfWheelZoom documentId={documentId} />
                            <ZoomGestureWrapper
                              documentId={documentId}
                              enablePinch={false}
                              enableWheel={false}
                              className="pdf-zoom-gesture"
                            >
                              <Scroller
                                documentId={documentId}
                                renderPage={renderPage}
                              />
                            </ZoomGestureWrapper>
                          </>
                        )}
                      </Viewport>
                    </div>
                  </div>
                )}
              </>
            )
          }
        </DocumentContent>
      </div>
    </div>
  );
}

// Full-page bitmaps grow quadratically with zoom. Keep a single raster
// under roughly 40 MiB decoded, independent of the display zoom.
const MAX_PAGE_PIXELS = 10_000_000;

function PdfBitmap({
  documentId,
  pageIndex,
}: {
  documentId: string;
  pageIndex: number;
}) {
  const state = useDocumentState(documentId);
  const size = state?.document?.pages[pageIndex]?.size;
  const scale = state?.scale ?? 1;
  const pixelScale = Math.min(
    scale * window.devicePixelRatio,
    size ? Math.sqrt(MAX_PAGE_PIXELS / (size.width * size.height)) : Infinity,
  );
  const [renderScale, setRenderScale] = useState(pixelScale);
  useEffect(() => {
    // A sharper bitmap can be reused for both panel sizes. Release it
    // after a large zoom-out so extreme zoom does not pin large images.
    if (renderScale >= pixelScale && renderScale <= pixelScale * 2) return;
    // The existing image follows layout immediately. Only rasterize again
    // once the user pauses, avoiding a queue of obsolete PDFium jobs.
    const timer = window.setTimeout(() => setRenderScale(pixelScale), 100);
    return () => window.clearTimeout(timer);
  }, [pixelScale, renderScale]);
  return (
    <RenderLayer
      documentId={documentId}
      pageIndex={pageIndex}
      scale={renderScale}
      dpr={1}
    />
  );
}

interface PdfPageProps {
  documentId: string;
  page: PageLayout;
  isMobile: boolean;
  onExplain?: (text: string, page: number) => void;
}

function PdfPage({ documentId, page, isMobile, onExplain }: PdfPageProps) {
  const content = (
    <Rotate
      documentId={documentId}
      pageIndex={page.pageIndex}
      className="bg-white"
      style={{ width: page.width, height: page.height }}
    >
      <div className="pdf-render-surface absolute inset-0 z-0">
        <PdfBitmap documentId={documentId} pageIndex={page.pageIndex} />
      </div>
      {!isMobile && (
        <div className="pdf-selection-surface absolute inset-0 z-10">
          <SelectionLayer
            documentId={documentId}
            pageIndex={page.pageIndex}
            selectionMenu={
              onExplain
                ? ({ menuWrapperProps, placement }) => (
                    <div {...menuWrapperProps}>
                      <PdfSelectionMenu
                        documentId={documentId}
                        above={placement.suggestTop}
                        onExplain={(text) =>
                          onExplain(text, page.pageIndex + 1)
                        }
                      />
                    </div>
                  )
                : undefined
            }
          />
        </div>
      )}
    </Rotate>
  );
  return (
    <div
      className={cn(
        "pdf-page relative mx-auto shadow-sm",
        isMobile && "pointer-events-none select-none",
      )}
      style={{ width: page.rotatedWidth, height: page.rotatedHeight }}
    >
      {isMobile ? (
        content
      ) : (
        <PagePointerProvider documentId={documentId} pageIndex={page.pageIndex}>
          {content}
        </PagePointerProvider>
      )}
    </div>
  );
}
