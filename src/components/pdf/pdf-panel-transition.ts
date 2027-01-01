export const MAX_EXAM_ONLY_PAGE_WIDTH = 980;
// A keyboard shortcut can finish a wheel gesture and open a panel in the
// same React commit, before the scroller's mutation observer has run.
export const pendingZoomAlignment = new WeakMap<HTMLElement, () => void>();
const timing = {
  duration: 160,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  fill: "both",
} as const;

const activeResizes = new WeakMap<HTMLElement, () => void>();

function alignResizedPages(
  view: HTMLElement,
  pages: HTMLElement,
  gap: number,
  oldWidth: number,
  scrollTop: number,
  center: number,
) {
  const width = parseFloat(getComputedStyle(pages).width);
  if (!width || width === oldWidth) return false;
  // EmbedPDF normally applies the scroll correction one frame later.
  pages.style.marginLeft = `${Math.max(0, (view.clientWidth - 2 * gap - pages.offsetWidth) / 2)}px`;
  if (scrollTop > gap)
    view.scrollTop =
      gap + ((scrollTop + center - gap) * width) / oldWidth - center;
  return true;
}

// Dragging and the thumbnail drawer both change the available width on every
// frame. Scale the cached pages and let EmbedPDF lay them out once at release.
export function previewPdfResize(pane: HTMLElement) {
  activeResizes.get(pane)?.();
  const box = pane.parentElement;
  const view = pane.querySelector<HTMLElement>(".pdf-viewport");
  const pages = view?.querySelector<HTMLElement>(".pdf-zoom-gesture");
  const scroller = pages?.firstElementChild;
  if (!box || !view || !pages || !scroller || pane.style.width) return;

  const gap = parseFloat(getComputedStyle(view).paddingLeft);
  const width = pane.clientWidth;
  const pageWidth = parseFloat(getComputedStyle(pages).width);
  const preferred = Number(pane.dataset.preferredWidth);
  const fit = (width: number) => Math.min(preferred, width - 2 * gap);
  // Leave native fit modes and horizontally panned pages to EmbedPDF.
  if (
    !Number.isFinite(preferred) ||
    !pageWidth ||
    pageWidth > width - 2 * gap + 1 ||
    Math.abs(pageWidth - fit(width)) > 1
  )
    return;

  pane.style.width = `${width}px`;
  const resize = new ResizeObserver(([entry]) => {
    const target = fit(entry.contentRect.width);
    if (target <= 0) return;
    const scale = target / pageWidth;
    const top = view.scrollTop;
    const center = top > gap ? view.clientHeight / 2 : 0;
    const grow = scale > 1;
    // Scale the whole viewport when growing so the old edges don't clip it.
    const layer = grow ? pane : pages;
    const origin = grow
      ? top
        ? center
        : gap
      : Math.max(0, top - gap) + center;
    (grow ? pages : pane).style.scale = "";
    layer.style.transformOrigin = `50% ${origin}px`;
    layer.style.scale = String(scale);
  });
  resize.observe(box);
  let timeout: number | undefined;
  let scrollTop = 0;
  const updated = new MutationObserver(() => {
    if (
      alignResizedPages(
        view,
        pages,
        gap,
        pageWidth,
        scrollTop,
        view.clientHeight / 2,
      )
    )
      cancel();
  });
  function cancel() {
    resize.disconnect();
    updated.disconnect();
    window.clearTimeout(timeout);
    pane.style.width = "";
    pane.style.scale = "";
    pane.style.transformOrigin = "";
    pages!.style.scale = "";
    pages!.style.transformOrigin = "";
    view!.classList.remove("pdf-panel-commit");
    activeResizes.delete(pane);
  }
  activeResizes.set(pane, cancel);
  return () => {
    if (activeResizes.get(pane) !== cancel) return;
    resize.disconnect();
    const target = fit(box.clientWidth);
    if (Math.abs(pageWidth - target) < 1) return cancel();
    scrollTop = view.scrollTop;
    view.classList.add("pdf-panel-commit");
    updated.observe(scroller, { attributes: true, attributeFilter: ["style"] });
    pane.style.width = "";
    timeout = window.setTimeout(cancel, 150);
  };
}

// Animate the already rendered pages. Keep EmbedPDF's viewport fixed until
// the slide ends so it only has to lay out the document at the final zoom.
export function slideExamPanel(
  row: HTMLElement,
  pane: HTMLElement,
  margin: string,
  previous?: () => void,
) {
  activeResizes.get(pane)?.();
  pendingZoomAlignment.get(pane)?.();
  const viewport = pane.querySelector<HTMLElement>(".pdf-viewport");
  const pages = viewport?.querySelector<HTMLElement>(".pdf-zoom-gesture");
  const scroller = pages?.firstElementChild;
  const start = row.clientWidth;
  const from = pages?.getBoundingClientRect().width;
  const measured = pane.clientWidth;
  previous?.();
  const gap = viewport ? parseFloat(getComputedStyle(viewport).paddingLeft) : 0;
  const preferredWidth =
    Number(pane.dataset.preferredWidth) || MAX_EXAM_ONLY_PAGE_WIDTH;
  const fit = (width: number) => Math.min(preferredWidth, width - gap * 2);
  const oldWidth = pages ? parseFloat(getComputedStyle(pages).width) : 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (
    !viewport ||
    !pages ||
    !scroller ||
    !from ||
    !oldWidth ||
    (Math.abs(oldWidth - fit(measured)) > 1 &&
      Math.abs(oldWidth - preferredWidth) > 1) ||
    reduced
  ) {
    // EmbedPDF manages native fit-page and fit-width modes.
    row.style.transition = reduced
      ? "none"
      : `margin-right ${timing.duration}ms ${timing.easing}`;
    row.style.marginRight = margin;
    return;
  }
  row.style.transition = "none";
  // Pin the viewport before measuring the destination. Otherwise a wide
  // page can lose its horizontal scroll position when the panel closes.
  pane.style.width = `${measured}px`;
  row.style.marginRight = margin;
  const end = row.clientWidth;
  if (start === end) {
    pane.style.width = "";
    return;
  }

  const sidebar = pane.parentElement?.previousElementSibling;
  const target = fit(
    end - (sidebar?.matches("nav:not([inert])") ? sidebar.clientWidth : 0),
  );
  const slide = row.animate(
    [start, end].map((width) => ({ width: `${width}px` })),
    timing,
  );
  const growing = Math.max(from, target) > oldWidth + 1;
  // A panned page is not necessarily centered in its old viewport. Bring
  // its center to the new pane's center as the page shrinks to fit.
  const pan =
    oldWidth > measured - 2 * gap
      ? viewport.scrollLeft - (oldWidth + 2 * gap - measured) / 2
      : 0;
  const recenter =
    pan && !growing
      ? pages.animate([{ translate: "0px" }, { translate: `${pan}px` }], timing)
      : undefined;
  const sheet = pages.querySelector<HTMLElement>(".pdf-page");
  const inset = sheet ? parseFloat(getComputedStyle(sheet).marginTop) : 0;
  // Near the top, the scaled scroll position can hit zero before the
  // animation ends. Limit the preview anchor to the reachable position.
  const center =
    viewport.scrollTop > gap
      ? Math.min(
          viewport.clientHeight / 2,
          target < oldWidth
            ? (viewport.scrollTop * target) / (oldWidth - target) - gap
            : Infinity,
        )
      : 0;
  const origin =
    inset +
    center +
    (growing
      ? viewport.scrollTop
        ? 0
        : gap
      : Math.max(0, viewport.scrollTop - gap));
  const preview = (growing ? pane : pages).animate(
    [from, target].map((width) => ({
      transformOrigin: `50% ${origin}px`,
      transform: `scale(${width / oldWidth})`,
    })),
    timing,
  );
  let timeout: number | undefined;
  let scrollTop = 0;
  const observer = new MutationObserver(() => {
    if (alignResizedPages(viewport, pages, gap, oldWidth, scrollTop, center))
      cancel();
  });
  function cancel() {
    observer.disconnect();
    window.clearTimeout(timeout);
    slide.onfinish = null;
    slide.cancel();
    preview.cancel();
    recenter?.cancel();
    pane.style.width = "";
    viewport?.classList.remove("pdf-panel-commit");
  }
  slide.onfinish = () => {
    scrollTop = viewport.scrollTop;
    pane.style.width = "";
    if (Math.abs(oldWidth - target) < 1) return cancel();
    recenter?.cancel();
    viewport.classList.add("pdf-panel-commit");
    viewport.scrollLeft = 0;
    observer.observe(scroller, {
      attributes: true,
      attributeFilter: ["style"],
    });
    // A zoom limit or document switch may prevent a layout change.
    timeout = window.setTimeout(cancel, 150);
  };
  return cancel;
}
