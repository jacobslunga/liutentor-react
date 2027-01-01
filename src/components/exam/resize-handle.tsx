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
      className={cn(
        "absolute inset-y-0 left-0 z-40 flex w-3 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center border-x bg-pdf-toolbar transition-colors select-none",
        isResizing
          ? "text-primary"
          : "text-muted-foreground hover:text-foreground",
      )}
      onMouseDown={start}
    >
      <DotsSixVerticalIcon className="size-4 shrink-0" />
    </div>
  );
}
