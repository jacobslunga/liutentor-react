import { useViewportElement } from "@embedpdf/plugin-viewport/react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

interface Metrics {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  trackWidth: number;
}

export function PdfScrollbars({ keepCenter }: { keepCenter: boolean }) {
  const viewportRef = useViewportElement();
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ pointerId: number; x: number; scroll: number } | null>(
    null,
  );
  const [m, setMetrics] = useState<Metrics>({
    scrollLeft: 0,
    scrollWidth: 0,
    clientWidth: 0,
    trackWidth: 0,
  });

  const maximum = Math.max(0, m.scrollWidth - m.clientWidth);
  const thumbWidth = Math.min(
    m.trackWidth,
    Math.max(40, (m.trackWidth * m.clientWidth) / (m.scrollWidth || 1)),
  );
  const travel = m.trackWidth - thumbWidth;
  const thumbLeft = maximum ? (m.scrollLeft / maximum) * travel : 0;
  const visible = maximum > 1;

  useEffect(() => {
    const el = viewportRef?.current;
    if (!el || !keepCenter) return;
    let width = el.clientWidth;
    let lastLeft = el.scrollLeft;
    let anchor: number | undefined;
    let pageWidth = 0;

    function onPan() {
      if (!el || el.clientWidth !== width || el.scrollLeft === lastLeft) return;
      lastLeft = el.scrollLeft;
      anchor = undefined;
    }

    // Reuse the same document coordinate across animation frames. Adding
    // deltas to rounded scrollLeft values would gradually shift the page.
    const resize = new ResizeObserver(() => {
      const next = el.clientWidth;
      if (!next || next === width) return;
      const page = el.querySelector<HTMLElement>(".pdf-zoom-gesture");
      // During the automatic zoom handoff CSS already centers the preview.
      // Its old layout width would cause a one-frame pan before the new raster fits.
      if (el.classList.contains("pdf-panel-commit")) {
        anchor = undefined;
        lastLeft = 0;
        el.scrollLeft = 0;
      } else if (page && width) {
        const gap = parseFloat(getComputedStyle(el).paddingLeft);
        if (pageWidth !== page.offsetWidth) anchor = undefined;
        pageWidth = page.offsetWidth;
        const full = pageWidth + 2 * gap;
        anchor ??= lastLeft + Math.min(width, full) / 2;
        el.scrollLeft = Math.min(full - next, anchor - next / 2);
        lastLeft = el.scrollLeft;
      }
      width = next;
    });
    resize.observe(el);
    el.addEventListener("scroll", onPan);
    return () => {
      resize.disconnect();
      el.removeEventListener("scroll", onPan);
    };
  }, [viewportRef, keepCenter]);

  useEffect(() => {
    const el = viewportRef?.current;
    if (!el) return;

    const update = () => {
      // Ignore temporary overflow while the preview is scaled down.
      if (el.classList.contains("pdf-panel-commit")) return;
      const next = {
        scrollLeft: el.scrollLeft,
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        trackWidth: trackRef.current?.clientWidth ?? 0,
      };
      setMetrics((prev) =>
        prev.scrollLeft === next.scrollLeft &&
        prev.scrollWidth === next.scrollWidth &&
        prev.clientWidth === next.clientWidth &&
        prev.trackWidth === next.trackWidth
          ? prev
          : next,
      );
    };

    const resize = new ResizeObserver(update);
    const observeContent = () => {
      resize.disconnect();
      resize.observe(el);
      for (const child of el.children) resize.observe(child);
      if (trackRef.current) resize.observe(trackRef.current);
      update();
    };
    let frame = 0;
    const scheduleUpdate = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        update();
      });
    };
    // Only direct-child changes need re-observing; style churn deeper in the
    // tree just needs a (coalesced) metrics refresh.
    const childMutations = new MutationObserver(observeContent);
    childMutations.observe(el, { childList: true });
    const styleMutations = new MutationObserver(scheduleUpdate);
    styleMutations.observe(el, {
      subtree: true,
      attributes: true,
      attributeFilter: ["style"],
    });
    el.addEventListener("scroll", update, { passive: true });
    observeContent();

    return () => {
      resize.disconnect();
      childMutations.disconnect();
      styleMutations.disconnect();
      cancelAnimationFrame(frame);
      el.removeEventListener("scroll", update);
    };
  }, [viewportRef, visible]);

  if (!visible) return null;

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    const track = trackRef.current;
    const el = viewportRef?.current;
    if (event.button !== 0 || !track || !el) return;
    event.preventDefault();
    if (event.target === track) {
      const x = event.clientX - track.getBoundingClientRect().left;
      el.scrollTo({
        left:
          Math.max(0, Math.min(1, (x - thumbWidth / 2) / (travel || 1))) *
          maximum,
      });
    }
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      scroll: el.scrollLeft,
    };
    track.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const el = viewportRef?.current;
    if (!drag.current || drag.current.pointerId !== event.pointerId || !el)
      return;
    el.scrollTo({
      left:
        drag.current.scroll +
        ((event.clientX - drag.current.x) / (travel || 1)) * maximum,
    });
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    const el = viewportRef?.current;
    if (!el) return;
    const positions: Record<string, number> = {
      ArrowLeft: el.scrollLeft - 80,
      ArrowRight: el.scrollLeft + 80,
      Home: 0,
      End: maximum,
      PageUp: el.scrollLeft - el.clientWidth,
      PageDown: el.scrollLeft + el.clientWidth,
    };
    const position = positions[event.key];
    if (position === undefined) return;
    event.preventDefault();
    el.scrollTo({ left: position });
  }

  const endDrag = () => {
    drag.current = null;
  };

  return (
    <div
      ref={trackRef}
      role="scrollbar"
      tabIndex={0}
      aria-label="Rulla PDF i sidled"
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={Math.round(maximum)}
      aria-valuenow={Math.round(m.scrollLeft)}
      className="absolute inset-x-4 bottom-[env(safe-area-inset-bottom,0px)] z-40 h-4 touch-none rounded-full select-none before:absolute before:inset-x-0 before:inset-y-1 before:rounded-full before:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={handleKey}
    >
      <div
        className="absolute inset-y-0 cursor-grab before:absolute before:inset-x-0 before:inset-y-[5px] before:rounded-full before:bg-muted-foreground active:cursor-grabbing"
        style={{ width: `${thumbWidth}px`, left: `${thumbLeft}px` }}
      />
    </div>
  );
}
