import { ArrowDownIcon } from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import { useChatStore } from "@/stores/chat";
import { cn } from "@/lib/utils";

export function ScrollToBottomButton({
  visible,
  onClick,
}: {
  visible: boolean;
  onClick: () => void;
}) {
  const generating = useChatStore((state) => state.isLoading);
  const shown = visible || generating;

  return (
    <IconButton
      size="icon"
      variant="outline"
      className={cn(
        "group absolute -top-12 left-1/2 -translate-x-1/2 transform-gpu rounded-full bg-popover shadow transition-opacity duration-150 ease-out disabled:opacity-100 motion-reduce:transition-none dark:bg-popover dark:hover:bg-muted",
        shown
          ? "pointer-events-auto opacity-100"
          : "pointer-events-none opacity-0",
      )}
      aria-label={generating ? "AI skriver ett svar" : "Scrolla längst ned"}
      aria-busy={generating}
      disabled={generating}
      hideTooltip
      tabIndex={shown && !generating ? 0 : -1}
      aria-hidden={!shown}
      onClick={onClick}
    >
      {generating ? (
        <span className="flex items-center gap-0.5" aria-hidden="true">
          {[0, 1, 2].map((dot) => (
            <span
              key={dot}
              className="size-1 animate-bounce rounded-full bg-muted-foreground motion-reduce:animate-none"
              style={{
                animationDelay: `${dot * 120}ms`,
                animationDuration: "700ms",
              }}
            />
          ))}
        </span>
      ) : (
        <ArrowDownIcon className="text-foreground transition-colors duration-200" />
      )}
    </IconButton>
  );
}
