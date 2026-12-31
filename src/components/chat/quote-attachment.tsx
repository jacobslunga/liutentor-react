import { useState } from "react";
import {
  ChatTextIcon,
  NotePencilIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { SelectionQuote } from "./selection-quote";

export function QuoteAttachment({
  text,
  draft,
  onEdit,
  onRemove,
}: {
  text: string;
  draft: string;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const comment = draft.trim();
  return (
    <div className="flex w-fit max-w-full items-start rounded-xl border border-input pr-1 text-sm">
      <HoverCard
        open={open}
        onOpenChange={setOpen}
        openDelay={180}
        closeDelay={180}
      >
        <HoverCardTrigger asChild>
          <button
            type="button"
            className="flex max-w-56 min-w-0 items-start gap-1.5 rounded-xl py-1.5 pr-1 pl-2.5 text-left"
            aria-label="Visa citat och kommentar"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <ChatTextIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0">
              <span className="block truncate font-medium">
                {comment || text}
              </span>
              {comment && (
                <span className="block truncate text-xs text-muted-foreground">
                  ”{text}”
                </span>
              )}
            </span>
          </button>
        </HoverCardTrigger>
        <HoverCardContent
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className="max-h-[min(20rem,50dvh,var(--radix-hover-card-content-available-height))] w-96 max-w-[calc(100vw-1.5rem)] overflow-y-auto overscroll-contain rounded-xl bg-card px-4 py-3 shadow-dialog"
        >
          <div className="sticky top-0 float-right ml-2 flex rounded-full bg-card text-muted-foreground">
            <IconButton
              type="button"
              size="icon-xs"
              hideTooltip
              aria-label="Redigera meddelandet"
              onClick={() => {
                setOpen(false);
                onEdit();
              }}
            >
              <NotePencilIcon />
            </IconButton>
            <IconButton
              type="button"
              size="icon-xs"
              hideTooltip
              aria-label="Ta bort markeringen"
              onClick={onRemove}
            >
              <TrashIcon />
            </IconButton>
          </div>
          <p className="mb-1 text-xs text-muted-foreground">Markerad text</p>
          <div className="wrap-anywhere">
            <SelectionQuote text={text} />
          </div>
          {comment && (
            <>
              <p className="mt-3 mb-1 text-xs text-muted-foreground">
                Kommentar
              </p>
              <p className="wrap-anywhere whitespace-pre-wrap">{comment}</p>
            </>
          )}
        </HoverCardContent>
      </HoverCard>
      <IconButton
        type="button"
        size="icon-xs"
        className="mt-1 shrink-0 rounded-full"
        aria-label="Ta bort citatet"
        onClick={onRemove}
      >
        <XIcon />
      </IconButton>
    </div>
  );
}
