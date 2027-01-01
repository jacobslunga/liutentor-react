import { useZoomCapability } from "@embedpdf/plugin-zoom/react";
import { useViewportElement } from "@embedpdf/plugin-viewport/react";
import { useContext, useEffect } from "react";
import { LiveZoomContext } from "./pdf-zoom-context";

const WHEEL_PIXELS_PER_NOTCH = 100;
const WHEEL_LINES_PER_NOTCH = 3;
const MAX_NOTCHES_PER_EVENT = 3;
const ZOOM_PER_NOTCH = 0.105;

const MOUSE_NOTCH_DELTA_THRESHOLD = 40;

function isMouseNotch(event: WheelEvent) {
  return (
    event.deltaMode !== WheelEvent.DOM_DELTA_PIXEL ||
    Math.abs(event.deltaY) >= MOUSE_NOTCH_DELTA_THRESHOLD
  );
}

function wheelNotches(event: WheelEvent) {
  switch (event.deltaMode) {
    case WheelEvent.DOM_DELTA_LINE:
      return event.deltaY / WHEEL_LINES_PER_NOTCH;
    case WheelEvent.DOM_DELTA_PAGE:
      return event.deltaY;
    default:
      return event.deltaY / WHEEL_PIXELS_PER_NOTCH;
  }
}

// Keep the preview and EmbedPDF on the same scale and pointer anchor. A
// pending gesture must finish before a shortcut or button resizes the pane.
export function PdfWheelZoom({ documentId }: { documentId: string }) {
  const viewportRef = useViewportElement();
  const liveZoom = useContext(LiveZoomContext);
  const { provides } = useZoomCapability();

  useEffect(() => {
    const viewport = viewportRef?.current;
    const pages = viewport?.querySelector<HTMLElement>(".pdf-zoom-gesture");
    if (!viewport || !pages || !provides) return;
    const zoom = provides.forDocument(documentId);
    function begin(event: WheelEvent, view: HTMLElement, sheet: HTMLElement) {
      const rect = view.getBoundingClientRect();
      const content = sheet.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(view).paddingLeft);
      const initial = zoom.getState().currentZoomLevel;
      return {
        initial,
        target: initial,
        gap,
        width: content.width,
        height: content.height,
        left: content.left - rect.left,
        top: content.top - rect.top,
        available: view.clientWidth - 2 * gap,
        bottom: view.clientHeight - gap,
        vx: event.clientX - rect.left,
        vy: event.clientY - rect.top,
      };
    }
    let gesture: ReturnType<typeof begin> | undefined;
    let timer: number | undefined;
    let frame = 0;
    const reset = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      frame = 0;
      gesture = undefined;
      pages.style.transform = "none";
      liveZoom?.set(1);
    };
    const commit = () => {
      if (!gesture) return;
      const { initial, target, vx, vy, width, available, gap } = gesture;
      reset();
      if (target !== initial)
        zoom.requestZoom(target, {
          vx:
            (width * target) / initial <= available ? gap + available / 2 : vx,
          vy,
        });
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        commit();
        return;
      }
      event.preventDefault();
      const notches = Math.max(
        -MAX_NOTCHES_PER_EVENT,
        Math.min(MAX_NOTCHES_PER_EVENT, wheelNotches(event)),
      );
      const factor = isMouseNotch(event)
        ? Math.exp(-ZOOM_PER_NOTCH * notches)
        : 1 - event.deltaY * 0.01;
      const g = (gesture ??= begin(event, viewport, pages));
      g.target = Math.min(10, Math.max(0.25, g.target * factor));
      // Match EmbedPDF's precision without rounding the accumulated gesture.
      const scale = Math.floor(g.target * 1000) / 1000 / g.initial;
      const width = g.width * scale;
      const left =
        width <= g.available
          ? g.gap + (g.available - width) / 2
          : Math.min(
              g.gap,
              Math.max(
                g.gap + g.available - width,
                g.vx + (g.left - g.vx) * scale,
              ),
            );
      const top = Math.min(
        g.gap,
        Math.max(g.bottom - g.height * scale, g.vy + (g.top - g.vy) * scale),
      );
      pages.style.transformOrigin = "0 0";
      pages.style.transform = `translate(${left - g.left}px,${top - g.top}px) scale(${scale})`;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (gesture) liveZoom?.set(gesture.target / gesture.initial);
        });
      window.clearTimeout(timer);
      timer = window.setTimeout(commit, 90);
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    document.addEventListener("pointerdown", commit, true);
    window.addEventListener("keydown", commit, true);
    return () => {
      viewport.removeEventListener("wheel", onWheel);
      document.removeEventListener("pointerdown", commit, true);
      window.removeEventListener("keydown", commit, true);
      if (gesture) reset();
    };
  }, [viewportRef, liveZoom, provides, documentId]);
  return null;
}
