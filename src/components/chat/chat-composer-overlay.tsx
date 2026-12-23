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
      className="pointer-events-none absolute inset-x-0 bottom-0 z-20 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-[max(1rem,env(safe-area-inset-bottom))]"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 -top-[46px] bottom-0 -z-10 bg-linear-to-b from-transparent via-background/90 to-background"
      />
      {children}
    </div>
  );
}
