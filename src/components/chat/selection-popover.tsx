import { ArrowBendUpLeftIcon } from "@/components/icons";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";

export function SelectionPopover({
  x,
  y,
  onReply,
}: {
  x: number;
  y: number;
  onReply: () => void;
}) {
  return createPortal(
    <div
      className="fixed z-50"
      style={{
        left: x,
        top: y,
        transform: "translate(-50%, 8px)",
      }}
    >
      <div className="duration-75 fade-in-0 motion-safe:animate-in">
        <Button
          variant="outline"
          size="sm"
          className="bg-popover text-popover-foreground shadow dark:bg-popover dark:hover:bg-muted"
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onReply();
          }}
        >
          Fråga LiU Tentor
          <ArrowBendUpLeftIcon />
        </Button>
      </div>
    </div>,
    document.body,
  );
}
