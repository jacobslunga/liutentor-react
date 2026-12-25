import { Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import {
  ChatCircleIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  XIcon,
} from "@/components/icons";
import { IconButton } from "@/components/shared/icon-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import type { Conversation } from "@/queries/conversations";

interface ChatSearchDialogProps {
  conversations: Conversation[];
  isPending: boolean;
  isError: boolean;
  onNavigate: () => void;
}

export function ChatSearchDialog({
  conversations,
  isPending,
  isError,
  onNavigate,
}: ChatSearchDialogProps) {
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const query = search.trim().toLocaleLowerCase("sv");
  const results = query
    ? conversations.filter((chat) =>
        [chat.title, chat.meta].some((text) =>
          text.toLocaleLowerCase("sv").includes(query),
        ),
      )
    : conversations;

  function getResultLinks() {
    return Array.from(listRef.current?.querySelectorAll("a") ?? []);
  }

  return (
    <Dialog onOpenChange={(open) => !open && setSearch("")}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="w-full justify-start gap-2 text-sm"
        >
          <MagnifyingGlassIcon />
          Sök
        </Button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-2xl bg-(--chat-composer) p-0 sm:max-w-[38rem]"
        onKeyDown={(event) => {
          if (
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey
          )
            return;
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          const links = getResultLinks();
          if (!links.length) return;
          if (event.target === inputRef.current) {
            event.preventDefault();
            (event.key === "ArrowDown" ? links[0] : links.at(-1))?.focus();
          } else {
            const index = links.findIndex((link) => link === event.target);
            if (index < 0) return;
            event.preventDefault();
            if (event.key === "ArrowUp" && index === 0)
              inputRef.current?.focus();
            else links[index + (event.key === "ArrowDown" ? 1 : -1)]?.focus();
          }
        }}
      >
        <DialogTitle className="sr-only">Sök bland chattar</DialogTitle>
        <form
          className="flex shrink-0 items-center gap-2 border-b border-(--chat-composer-border) px-4 py-2"
          onSubmit={(event) => {
            event.preventDefault();
            getResultLinks()[0]?.click();
          }}
        >
          <MagnifyingGlassIcon className="size-4 shrink-0 text-muted-foreground" />
          <input
            ref={inputRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Sök bland chattar"
            placeholder="Sök bland chattar…"
            className="h-9 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
          <DialogClose asChild>
            <IconButton
              type="button"
              variant="ghost"
              aria-label="Stäng sökning"
              hideTooltip
            >
              <XIcon />
            </IconButton>
          </DialogClose>
        </form>
        <div className="min-h-28 overflow-y-auto overscroll-contain px-2 py-3 sm:max-h-[25rem]">
          <h3 className="px-2.5 pb-2 text-xs text-muted-foreground">
            {query ? "Sökresultat" : "Senaste"}
          </h3>
          {isPending ? (
            <p role="status" className="px-2.5 py-2 text-muted-foreground">
              Hämtar chattar…
            </p>
          ) : isError ? (
            <p role="status" className="px-2.5 py-2 text-destructive">
              Kunde inte hämta chattar.
            </p>
          ) : results.length ? (
            <ul ref={listRef}>
              {results.map((chat) => (
                <li key={chat.id}>
                  <DialogClose asChild>
                    <Link
                      to="/chatt/$conversationId"
                      params={{ conversationId: chat.id }}
                      onClick={onNavigate}
                      className="group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm outline-none hover:bg-selected focus-visible:bg-selected"
                    >
                      <ChatCircleIcon className="size-4 shrink-0 text-muted-foreground" />
                      <span
                        className="min-w-0 flex-1 truncate"
                        title={chat.title}
                      >
                        {chat.title}
                      </span>
                    </Link>
                  </DialogClose>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="px-2.5 py-2 text-muted-foreground">
              {query ? "Inga chattar hittades." : "Dina chattar hamnar här."}
            </p>
          )}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-(--chat-composer-border) px-3 py-2">
          <DialogClose asChild>
            <Button asChild size="xs" variant="ghost">
              <Link to="/chatt" onClick={onNavigate}>
                <PlusIcon /> Ny chatt
              </Link>
            </Button>
          </DialogClose>
          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <span>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> Välj
            </span>
            <span>
              <Kbd>Enter</Kbd> Öppna
            </span>
            <span>
              <Kbd>Esc</Kbd> Stäng
            </span>
          </div>
        </footer>
      </DialogContent>
    </Dialog>
  );
}
