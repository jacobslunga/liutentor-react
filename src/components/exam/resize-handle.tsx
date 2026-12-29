import { DotsSixVerticalIcon } from "@/components/icons";
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { cn } from "@/lib/utils";

interface ResizeHandleProps {
  onResize: (clientX: number) => void;
  constrainX?: (clientX: number) => number;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}

export function ResizeHandle({
  onResize,
  constrainX = (x) => x,
  onResizeStart,
  onResizeEnd,
}: ResizeHandleProps) {
  const [isResizing, setIsResizing] = useState(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanupRef.current?.(), []);

  function start(event: MouseEvent) {
    if (event.button !== 0) return;
    event.preventDefault();
    cleanupRef.current?.();
    setIsResizing(true);
    onResizeStart?.();
    document.body.classList.add("select-none", "cursor-col-resize");

    const handle = event.currentTarget as HTMLDivElement;
    const rect = handle.getBoundingClientRect();
    const origin = rect.left + rect.width / 2;
    const offset = event.clientX - origin;
    let frame = 0;
    let pointerX = event.clientX;
    const update = () => {
      frame = 0;
      onResize(constrainX(pointerX - offset));
    };
    const move = (e: globalThis.MouseEvent) => {
      pointerX = e.clientX;
      if (!frame) frame = requestAnimationFrame(update);
    };
    const cleanup = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.classList.remove("select-none", "cursor-col-resize");
      cleanupRef.current = null;
    };
    const cancel = () => {
      cleanup();
      setIsResizing(false);
      onResizeEnd?.();
    };
    const up = (e: globalThis.MouseEvent) => {
      // Commit the release position, including the last move before a frame.
      onResize(constrainX(e.clientX - offset));
      cancel();
    };
    cleanupRef.current = cleanup;
    window.addEventListener("blur", cancel);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }

  return (
    <div
      className="group absolute inset-y-0 left-0 z-40 flex w-5 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center outline-none select-none"
      onMouseDown={start}
    >
      <div
        className={cn(
          "absolute inset-y-0 w-px transition-colors duration-200 group-hover:w-0.5",
          isResizing ? "bg-primary" : "bg-border group-hover:bg-primary/50",
        )}
      />
      <div
        className={cn(
          "relative flex h-8 w-4 items-center justify-center rounded-sm border bg-background shadow transition-colors duration-200 dark:bg-muted",
          isResizing
            ? "scale-110 border-primary"
            : "group-hover:border-primary/50",
        )}
      >
        <DotsSixVerticalIcon
          className={cn(
            "size-3.5",
            isResizing ? "text-primary" : "text-muted-foreground",
          )}
        />
      </div>
    </div>
  );
}
