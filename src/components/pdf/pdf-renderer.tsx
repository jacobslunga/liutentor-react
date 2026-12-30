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
  memo,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLatest } from "@/hooks/use-latest";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { usePageLoadingTask } from "@/stores/page-loading";
import { PdfCopyShortcut } from "./pdf-copy-shortcut";
import { PdfPageControls, PdfZoomControls } from "./pdf-page-controls";
import { MAX_EXAM_ONLY_PAGE_WIDTH } from "./pdf-panel-transition";
import { PdfScrollbars } from "./pdf-scrollbars";
import { PdfSelectionMenu } from "./pdf-selection-menu";
import { PdfWheelZoom } from "./pdf-wheel-zoom";
import { createLiveZoomStore, LiveZoomContext } from "./pdf-zoom-context";
import { PdfZoomController } from "./pdf-zoom-controller";
import { PdfPageSidebar } from "./pdf-page-sidebar";
import "./pdf.css";

export type PdfLayoutMode = "exam-only" | "exam-with-facit" | "default";

export type PdfRendererProps = PdfSource & {
  initialPage?: number;
  mobileToolbarActions?: ReactNode;
  layoutMode?: PdfLayoutMode;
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
  layoutMode = "default",
  explainEnabled = false,
  onExplain,
  initialPage,
  mobileToolbarActions,
  ...source
}: PdfRendererProps) {
  const { engine, isLoading } = usePdfiumEngine();
  const { data: pdf, isPending, isError, refetch } = useQuery(pdfQuery(source));
  usePageLoadingTask(!isError && (isPending || isLoading || !engine));

  const isMobile = useMediaQuery(MOBILE_QUERY);
  const [liveZoom] = useState(createLiveZoomStore);
  const maxPageWidth =
    layoutMode === "exam-only"
      ? MAX_EXAM_ONLY_PAGE_WIDTH
      : layoutMode === "exam-with-facit"
        ? Infinity
        : null;

  const preview = "courseFile" in source;
  const plugins = useMemo(
    () => [
      createPluginRegistration(DocumentManagerPluginPackage, {
        // PDFium can transfer the buffer to its worker. Keep the cached original intact.
        initialDocuments: pdf
          ? [{ buffer: pdf.slice(0), name: "document.pdf" }]
          : [],
      }),
      createPluginRegistration(ViewportPluginPackage),
      // Keep one adjacent page ready in each direction at high zoom.
      createPluginRegistration(ScrollPluginPackage, { defaultBufferSize: 1 }),
      createPluginRegistration(RenderPluginPackage),
      createPluginRegistration(RotatePluginPackage),
      createPluginRegistration(ZoomPluginPackage, {
        defaultZoomLevel: preview ? ZoomMode.FitPage : ZoomMode.FitWidth,
      }),
      createPluginRegistration(InteractionManagerPluginPackage),
      createPluginRegistration(SelectionPluginPackage, {
        toleranceFactor: 2.0,
        minSelectionDragDistance: 5,
      }),
    ],
    [pdf, preview],
  );

  const onExplainRef = useLatest(onExplain);
  const explain = useCallback(
    (text: string, page: number) => onExplainRef.current?.(text, page),
    [onExplainRef],
  );

  return (
    <div className="group/pdf relative isolate h-full w-full overflow-hidden bg-background">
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
                      positionKey={
                        "pdfUrl" in source
                          ? `pdf-position:${source.pdfUrl}`
                          : undefined
                      }
                      fitPage={preview}
                      initialPage={initialPage}
                      documentId={activeDocumentId}
                      isMobile={isMobile}
                      mobileToolbarActions={mobileToolbarActions}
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
  positionKey?: string;
  fitPage: boolean;
  initialPage?: number;
  mobileToolbarActions?: ReactNode;
  documentId: string;
  isMobile: boolean;
  maxPageWidth: number | null;
  onExplain?: (text: string, page: number) => void;
}

function PdfDocument({
  positionKey,
  fitPage,
  documentId,
  isMobile,
  maxPageWidth,
  initialPage,
  mobileToolbarActions,
  onExplain,
}: PdfDocumentProps) {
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
    <>
      <PdfZoomController
        positionKey={positionKey}
        fitPage={fitPage}
        initialPage={initialPage}
        documentId={documentId}
        maxPageWidth={maxPageWidth}
      >
        {!isMobile && !mobileToolbarActions && (
          <PdfPageControls
            documentId={documentId}
            className="absolute bottom-4 left-1/2 z-30 -translate-x-1/2"
          />
        )}
      </PdfZoomController>

      {(isMobile || mobileToolbarActions) && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-3 bg-[linear-gradient(to_top,var(--background)_0%,var(--background)_25%,transparent_100%)] px-4 pt-12 pb-[calc(16px+env(safe-area-inset-bottom,0px))]">
          <PdfZoomControls
            documentId={documentId}
            className={cn(
              "pointer-events-auto",
              !mobileToolbarActions && "mx-auto",
            )}
          />
          {mobileToolbarActions && (
            <div className="pointer-events-auto">{mobileToolbarActions}</div>
          )}
        </div>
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
                <div className="h-full w-full">
                  <Viewport
                    documentId={documentId}
                    className="pdf-viewport bg-background"
                  >
                    <PdfScrollbars keepCenter={maxPageWidth !== null} />
                    <PdfCopyShortcut />
                    {isMobile ? (
                      <Scroller
                        documentId={documentId}
                        renderPage={renderPage}
                      />
                    ) : (
                      <>
                        <PdfWheelZoom />
                        <ZoomGestureWrapper
                          documentId={documentId}
                          enablePinch={false}
                          enableWheel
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
              )}
            </>
          )
        }
      </DocumentContent>
    </>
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
  return (
    <div
      className="pdf-page relative mx-auto my-4"
      style={{ width: page.rotatedWidth, height: page.rotatedHeight }}
    >
      <PagePointerProvider
        documentId={documentId}
        pageIndex={page.pageIndex}
        className={cn(isMobile && "pdf-mobile-pointer")}
      >
        <Rotate
          documentId={documentId}
          pageIndex={page.pageIndex}

          className="bg-background"
          style={{ width: page.width, height: page.height }}
        >
          <div className="pdf-render-surface absolute inset-0 z-0">
            <PdfBitmap documentId={documentId} pageIndex={page.pageIndex} />
          </div>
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
        </Rotate>
      </PagePointerProvider>
    </div>
  );
}
