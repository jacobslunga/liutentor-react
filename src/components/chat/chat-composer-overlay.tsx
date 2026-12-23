import { useLayoutEffect, useRef, type ReactNode } from "react";

export function ChatComposerOverlay({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const overlay = ref.current;
    const container = overlay?.parentElement;
    if (!overlay || !container) return;

    // Keep the transcript scrollable behind the composer, including tall drafts.
    const measure = () => {
      container.style.setProperty(
        "--composer-height",
        `${overlay.offsetHeight}px`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(overlay);
    return () => {
      observer.disconnect();
      container.style.removeProperty("--composer-height");
    };
  }, []);

  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20"
    >
      {children}
    </div>
  );
}
