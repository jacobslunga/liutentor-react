import { useScrollCapability } from "@embedpdf/plugin-scroll/react";
import { useViewportCapability } from "@embedpdf/plugin-viewport/react";
import { useZoomCapability, ZoomMode } from "@embedpdf/plugin-zoom/react";
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { ResetZoomContext } from "./pdf-zoom-context";

interface PdfPosition {
  y: number;
  x: number;
  manualZoom?: number;
}

function takeReloadPosition(key: string): PdfPosition | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    // The navigation entry survives client-side routing. Consume the position
    // once so returning from search always starts at the top.
    sessionStorage.removeItem(key);
    const [navigation] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[];
    if (
      navigation?.type !== "reload" ||
      new URL(navigation.name).pathname !== location.pathname
    )
      return null;
    const saved = JSON.parse(raw);
    if (
      Number.isFinite(saved?.y) &&
      Number.isFinite(saved?.x) &&
      (saved.manualZoom === undefined ||
        (Number.isFinite(saved.manualZoom) && saved.manualZoom > 0))
    )
      return saved;
  } catch {
    // Storage can be disabled or contain an older format.
  }
  return null;
}

export function PdfZoomController({
  positionKey,
  documentId,
  fitPage,
  maxPageWidth,
  initialPage,
  children,
}: {
  positionKey?: string;
  documentId: string;
  fitPage: boolean;
  maxPageWidth: number | null;
  initialPage?: number;
  children?: ReactNode;
}) {
  const { provides: zoomCapability } = useZoomCapability();
  const { provides: viewport } = useViewportCapability();
  const { provides: scroll } = useScrollCapability();

  const lastApplied = useRef(0);
  const lastWidth = useRef(0);

  const availableWidth = useCallback((): number | null => {
    if (!viewport) return null;
    const width =
      viewport.forDocument(documentId).getMetrics().clientWidth -
      2 * viewport.getViewportGap();
    return width > 0 ? width : null;
  }, [viewport, documentId]);

  const contentWidth = useCallback((): number | null => {
    if (!scroll) return null;
    const spreads = scroll
      .forDocument(documentId)
      .getSpreadPagesWithRotatedSize();
    if (!spreads?.length) return null;

    const pageGap = scroll.getPageGap();
    let widest = 0;
    for (const spread of spreads) {
      const width = spread.reduce(
        (total, page, i) => total + page.rotatedSize.width + (i ? pageGap : 0),
        0,
      );
      widest = Math.max(widest, width);
    }
    return widest > 0 ? widest : null;
  }, [scroll, documentId]);

  const apply = useCallback(
    (force = false) => {
      const zoom = zoomCapability?.forDocument(documentId);
      if (!zoom || !viewport) return;
      const available = availableWidth();
      if (!available) return;
      lastWidth.current = available;
      const level = zoom.getState().zoomLevel;
      if (!force && typeof level === "number" && level !== lastApplied.current)
        return;

      // Anchor the first visible line, accounting for the unscaled viewport padding.
      const { scrollTop } = viewport.forDocument(documentId).getMetrics();
      const anchor = {
        vx: 0,
        vy: scrollTop === 0 ? viewport.getViewportGap() : 0,
      };

      // Use a numeric fit so we can distinguish automatic zoom from user zoom
      // and avoid a second, delayed resize from EmbedPDF's fit-width mode.
      const content = maxPageWidth !== null ? contentWidth() : null;
      if (maxPageWidth === null || !content) {
        lastApplied.current = 0;
        zoom.requestZoom(
          fitPage ? ZoomMode.FitPage : ZoomMode.FitWidth,
          anchor,
        );
        return;
      }

      const target = Math.min(available, maxPageWidth) / content;
      if (!force && level === Math.floor(target * 1000) / 1000) return;
      zoom.requestZoom(target, anchor);
      // EmbedPDF rounds numeric zoom levels internally.
      lastApplied.current = zoom.getState().currentZoomLevel;
    },
    [
      zoomCapability,
      viewport,
      documentId,
      availableWidth,
      contentWidth,
      maxPageWidth,
      fitPage,
    ],
  );

  const scrollToTop = useCallback(() => {
    viewport?.forDocument(documentId).scrollTo({ x: 0, y: 0 });
  }, [viewport, documentId]);

  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  }, [apply]);

  useEffect(() => {
    lastApplied.current = 0;
    lastWidth.current = 0;
  }, [documentId]);

  useEffect(() => {
    apply();
  }, [apply]);

  useEffect(() => {
    if (!scroll || !viewport || !zoomCapability) return;
    const view = viewport.forDocument(documentId);
    const zoom = zoomCapability.forDocument(documentId);
    const gap = viewport.getViewportGap();
    let frame = 0;
    let ready = false;
    const unsubscribe = scroll.onLayoutReady((event) => {
      if (event.documentId !== documentId || ready) return;
      applyRef.current();
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (initialPage && initialPage > 1 && initialPage <= event.totalPages) {
          scroll
            .forDocument(documentId)
            .scrollToPage({ pageNumber: initialPage, behavior: "instant" });
        } else if (positionKey) {
          const saved = takeReloadPosition(positionKey);
          if (saved?.manualZoom) {
            lastApplied.current = 0;
            zoom.requestZoom(saved.manualZoom);
          }
          view.scrollTo({
            x: saved?.x ?? 0,
            y: saved?.y ? gap + saved.y * zoom.getState().currentZoomLevel : 0,
            behavior: "instant",
          });
        } else {
          scrollToTop();
        }
        ready = true;
      });
    });

    // Save in document units so reopening without the chat uses the same line.
    function save() {
      if (!ready || !positionKey) return;
      const { scrollTop, scrollLeft, clientHeight } = view.getMetrics();
      if (!clientHeight) return;
      const { zoomLevel, currentZoomLevel } = zoom.getState();
      const position: PdfPosition = {
        x: scrollLeft,
        y: Math.max(0, scrollTop - gap) / currentZoomLevel,
        manualZoom:
          typeof zoomLevel === "number" && zoomLevel !== lastApplied.current
            ? currentZoomLevel
            : undefined,
      };
      try {
        if (position.y || position.manualZoom)
          sessionStorage.setItem(positionKey, JSON.stringify(position));
        else sessionStorage.removeItem(positionKey);
      } catch {
        // Storage can be disabled in private browsing.
      }
    }
    window.addEventListener("pagehide", save);
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
      window.removeEventListener("pagehide", save);
    };
  }, [
    scroll,
    viewport,
    zoomCapability,
    documentId,
    scrollToTop,
    initialPage,
    positionKey,
  ]);

  useEffect(() => {
    if (!viewport || !zoomCapability) return;
    const zoom = zoomCapability.forDocument(documentId);
    return viewport.onViewportResize((event) => {
      if (event.documentId !== documentId) return;
      const width = availableWidth();
      if (!width || Math.abs(width - lastWidth.current) < 1) return;
      const previous = lastWidth.current;
      const level = zoom.getState().zoomLevel;
      if (
        typeof level === "number" &&
        level !== lastApplied.current &&
        previous
      ) {
        lastWidth.current = width;
        // Desktop exam panes center manual zoom synchronously in PdfScrollbars.
        if (maxPageWidth !== null) return;
        const { scrollLeft, scrollTop } = event.metrics;
        const pageWidth = (contentWidth() ?? 0) * level;
        const x = scrollLeft + (Math.min(previous, pageWidth) - width) / 2;
        viewport
          .forDocument(documentId)
          .scrollTo({ x: Math.max(0, x), y: scrollTop, behavior: "instant" });
      } else {
        applyRef.current();
      }
    });
  }, [
    viewport,
    zoomCapability,
    documentId,
    availableWidth,
    contentWidth,
    maxPageWidth,
  ]);

  const reset = useCallback(() => {
    apply(true);
    requestAnimationFrame(scrollToTop);
  }, [apply, scrollToTop]);

  return (
    <ResetZoomContext.Provider value={reset}>
      {children}
    </ResetZoomContext.Provider>
  );
}
