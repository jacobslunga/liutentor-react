import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpIcon } from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/components/ui/popover";

export function SelectionPopover({
  range,
  onAttach,
  onComment,
  onDismiss,
}: {
  range: Range;
  onAttach: () => void;
  onComment: (comment: string) => void;
  onDismiss: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    if (!editing) return;
    input.current?.focus({ preventScroll: true });
    if (!CSS.highlights) return;
    // Keep the passage visible independently of the textarea's selection.
    const highlight = new Highlight(range);
    CSS.highlights.set("chat-quote", highlight);
    window.getSelection()?.removeAllRanges();
    return () => {
      if (CSS.highlights.get("chat-quote") === highlight)
        CSS.highlights.delete("chat-quote");
    };
  }, [editing, range]);

  return (
    <Popover
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <PopoverAnchor virtualRef={{ current: range }} />
      <PopoverContent
        aria-label="Fråga LiU Tentor"
        side="top"
        align="start"
        alignOffset={-20}
        sideOffset={8}
        collisionPadding={8}
        updatePositionStrategy="always"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        className="w-fit max-w-[calc(100vw-1rem)] rounded-[22px] border border-input bg-card p-0 shadow-dialog ring-0"
      >
        {!editing ? (
          <Button
            variant="ghost"
            className="rounded-full bg-clip-border px-3"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onAttach();
              setEditing(true);
            }}
          >
            Fråga LiU Tentor
          </Button>
        ) : (
          <form
            className="flex w-76 max-w-full items-end gap-2 py-2 pr-2 pl-4"
            onSubmit={(event) => {
              event.preventDefault();
              onDismiss();
              onComment(input.current?.value.trim() ?? "");
            }}
          >
            <textarea
              ref={input}
              rows={1}
              aria-label="Kommentar till markeringen"
              placeholder="Lägg till en valfri kommentar …"
              className="max-h-32 min-w-0 flex-1 resize-none bg-transparent py-1 text-sm leading-5 outline-none placeholder:text-subtle"
              onInput={({ currentTarget }) => {
                currentTarget.style.height = "auto";
                currentTarget.style.height = currentTarget.scrollHeight + "px";
              }}
              onKeyDown={(event) => {
                if (
                  event.key !== "Enter" ||
                  event.shiftKey ||
                  event.nativeEvent.isComposing
                )
                  return;
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }}
            />
            <IconButton
              type="submit"
              size="icon-sm"
              variant="default"
              hideTooltip
              aria-label="Bifoga i chatten"
            >
              <ArrowUpIcon />
            </IconButton>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}
