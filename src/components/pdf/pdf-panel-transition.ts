export const MAX_EXAM_ONLY_PAGE_WIDTH = 980;
const timing = {
  duration: 200,
  easing: "cubic-bezier(0.32, 0.72, 0, 1)",
  fill: "both",
} as const;

// Animate the already rendered pages. Keep EmbedPDF's viewport fixed until
// the slide ends so it only has to lay out the document at the final zoom.
export function slideExamPanel(
  row: HTMLElement,
  pane: HTMLElement,
  margin: string,
  previous?: () => void,
) {
  const viewport = pane.querySelector<HTMLElement>(".pdf-viewport");
  const pages = viewport?.querySelector<HTMLElement>(".pdf-zoom-gesture");
  const scroller = pages?.firstElementChild;
  const start = row.clientWidth;
  const from = pages?.getBoundingClientRect().width;
  const measured = pane.clientWidth;
  previous?.();
  const gap = viewport ? parseFloat(getComputedStyle(viewport).paddingLeft) : 0;
  const fit = (width: number) =>
    Math.min(MAX_EXAM_ONLY_PAGE_WIDTH, width - gap * 2);
  const oldWidth = pages ? parseFloat(getComputedStyle(pages).width) : 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (
    !viewport ||
    !pages ||
    !scroller ||
    !from ||
    !oldWidth ||
    Math.abs(oldWidth - fit(measured)) > 1 ||
    reduced
  ) {
    // Manually zoomed pages pan with the pane instead of scaling.
    row.style.transition = reduced
      ? "none"
      : "margin-right 200ms cubic-bezier(0.32, 0.72, 0, 1)";
    row.style.marginRight = margin;
    return;
  }
  row.style.transition = "none";
  row.style.marginRight = margin;
  const end = row.clientWidth;
  if (start === end) return;

  pane.style.width = `${measured}px`;
  const slide = row.animate(
    [start, end].map((width) => ({ width: `${width}px` })),
    timing,
  );
  const target = fit(end);
  const growing = Math.max(from, target) > oldWidth + 1;
  const sheet = pages.querySelector<HTMLElement>(".pdf-page");
  const inset = sheet ? parseFloat(getComputedStyle(sheet).marginTop) : 0;
  const origin =
    inset +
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
    const width = parseFloat(getComputedStyle(pages).width);
    if (!width || width === oldWidth) return;
    // EmbedPDF normally applies the scroll correction one frame later.
    pages.style.marginLeft = `${Math.max(0, (end - 2 * gap - pages.offsetWidth) / 2)}px`;
    if (scrollTop > gap)
      viewport.scrollTop = gap + ((scrollTop - gap) * width) / oldWidth;
    cancel();
  });
  function cancel() {
    observer.disconnect();
    window.clearTimeout(timeout);
    slide.onfinish = null;
    slide.cancel();
    preview.cancel();
    pane.style.width = "";
    viewport?.classList.remove("pdf-panel-commit");
  }
  slide.onfinish = () => {
    scrollTop = viewport.scrollTop;
    pane.style.width = "";
    if (Math.abs(oldWidth - target) < 1) return cancel();
    viewport.classList.add("pdf-panel-commit");
    observer.observe(scroller, {
      attributes: true,
      attributeFilter: ["style"],
    });
    // A zoom limit or document switch may prevent a layout change.
    timeout = window.setTimeout(cancel, 150);
  };
  return cancel;
}
