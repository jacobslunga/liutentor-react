import { DialogPresence } from "@/components/shared/dialog-presence";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { m } from "framer-motion";
import {
  DotsThreeIcon,
  MagnifyingGlassIcon,
  NotePencilIcon,
  SidebarSimpleIcon,
  TrashIcon,
  XIcon,
} from "@/components/icons";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AuthActions } from "@/components/auth/auth-actions";
import { TypedTitle } from "@/components/chat/conversation-title";
import { Logo } from "@/components/layout/logo";
import { UserDropdown } from "@/components/auth/user-dropdown";
import { Input } from "@/components/ui/input";
import { RouterLinkButton } from "@/components/shared/router-link";
import { useConversationList } from "@/hooks/use-conversation-list";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/queries/conversations";
import { useChatStore } from "@/stores/chat";
import {
  isSidebarShortcut,
  sidebarWidth,
  useVisibleSidebarWidth,
  useLearnSidebar,
} from "@/stores/learn-sidebar";
import {
  DEFAULT_CHAT_SIDEBAR_WIDTH,
  useSettingsStore,
} from "@/stores/settings";
import { ChatSettingsMenu } from "./chat-settings-menu";
import { SidebarCourses } from "./sidebar-courses";
import { SIDEBAR_SHORTCUT } from "./sidebar-shortcut";
import { IconButton } from "@/components/shared/icon-button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ChatSidebar() {
  const { inline, open, setOpen } = useLearnSidebar();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSidebarShortcut(e)) return;
      e.preventDefault();
      setOpen(!open);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (inline || !open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [inline, open, setOpen]);

  if (inline) return <InlineSidebar open={open} />;

  return (
    <>
      <m.div
        aria-hidden
        initial={false}
        animate={{ opacity: open ? 1 : 0 }}
        className={cn(
          "fixed inset-0 z-40 bg-overlay/30 backdrop-blur-sm",
          !open && "pointer-events-none",
        )}
        onClick={() => setOpen(false)}
      />
      <m.aside
        aria-label="Chattar och kurser"
        aria-hidden={!open}
        inert={!open}
        className="fixed inset-y-0 left-0 z-50 w-[min(21rem,92vw)] bg-sidebar"
        initial={false}
        animate={{ x: open ? "0%" : "-100%" }}
      >
        <SidebarContent />
      </m.aside>
    </>
  );
}

const MIN_WIDTH = 208;
const MAX_WIDTH = 480;
const KEY_STEP = 16;

const clampWidth = (width: number) =>
  Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)));

function InlineSidebar({ open }: { open: boolean }) {
  const visibleWidth = useVisibleSidebarWidth(open);
  const storedWidth = useSettingsStore((s) => s.chatSidebarWidth);
  const setStoredWidth = useSettingsStore((s) => s.setChatSidebarWidth);
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);

  function endDrag() {
    if (!drag.current) return;
    drag.current = null;
    document.body.style.removeProperty("cursor");
    setStoredWidth(sidebarWidth.get());
  }

  return (
    <m.aside
      aria-label="Chattar och kurser"
      style={{ width: visibleWidth }}
      inert={!open}
      className="absolute inset-y-0 left-0 z-30 overflow-hidden bg-sidebar"
    >
      <m.div
        style={{ width: sidebarWidth }}
        className="h-full border-r"
      >
        <SidebarContent />
      </m.div>
      {open && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Sidopanelens bredd"
          aria-valuemin={MIN_WIDTH}
          aria-valuemax={MAX_WIDTH}
          aria-valuenow={storedWidth}
          tabIndex={0}
          className="absolute inset-y-0 right-0 z-10 w-1.5 cursor-col-resize touch-none outline-none select-none focus-visible:bg-ring"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = {
              startX: e.clientX,
              startWidth: sidebarWidth.get(),
            };

            document.body.style.cursor = "col-resize";
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            sidebarWidth.set(
              clampWidth(
                drag.current.startWidth + e.clientX - drag.current.startX,
              ),
            );
          }}
          onPointerUp={endDrag}
          onLostPointerCapture={endDrag}
          onDoubleClick={() => setStoredWidth(DEFAULT_CHAT_SIDEBAR_WIDTH)}
          onKeyDown={(e) => {
            const delta =
              e.key === "ArrowLeft"
                ? -KEY_STEP
                : e.key === "ArrowRight"
                  ? KEY_STEP
                  : 0;
            if (!delta) return;
            e.preventDefault();
            setStoredWidth(clampWidth(storedWidth + delta));
          }}
        />
      )}
    </m.aside>
  );
}

function SidebarContent() {
  const { setOpen, closeDrawer } = useLearnSidebar();
  const navigate = useNavigate();
  const { conversationId } = useParams({ strict: false });
  const activeId = conversationId ?? null;
  const [search, setSearch] = useState<string | null>(null);
  const { conversations, isPending, isError, isSignedIn, remove } =
    useConversationList("learn");
  const [pendingDelete, setPendingDelete] = useState<Conversation | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await remove([pendingDelete.id]);
      if (pendingDelete.id === activeId)
        void navigate({ to: "/chatt", replace: true });
      toast.success("Chatten raderades");
      setPendingDelete(null);
    } catch {
      toast.error("Kunde inte radera chatten.");
    } finally {
      setDeleting(false);
    }
  }

  const query = search?.trim().toLocaleLowerCase("sv");
  const matches = query
    ? conversations.filter((item) =>
        [item.title, item.meta].some((value) =>
          value?.toLocaleLowerCase("sv").includes(query),
        ),
      )
    : conversations;
  let body;
  if (isPending)
    body = (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        Hämtar chattar...
      </p>
    );
  else if (isError)
    body = (
      <p className="px-3 py-2 text-sm text-destructive">
        Kunde inte hämta chattar.
      </p>
    );
  else if (!matches.length)
    body = (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        {query ? "Inga chattar hittades." : "Dina chattar hamnar här."}
      </p>
    );
  else
    body = (
      <ul>
        {matches.map((item) => (
          <li
            key={item.id}
            className={cn(
              "group relative flex items-center rounded-md transition-colors",
              item.id === activeId
                ? "bg-selected hover:bg-selected-hover"
                : "hover:bg-hover",
            )}
          >
            <Link
              to="/chatt/$conversationId"
              params={{ conversationId: item.id }}
              className="min-w-0 flex-1 py-2 pr-8 pl-2.5"
              title={[item.title, item.meta].filter(Boolean).join(" · ")}
              onClick={closeDrawer}
            >
              <p
                className={cn(
                  "truncate text-sm text-foreground/80",
                  item.id === activeId && "text-foreground",
                )}
              >
                <RowTitle conversation={item} />
              </p>
            </Link>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <IconButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Alternativ för ${item.title}`}
                  hideTooltip
                  className="absolute right-1 opacity-100 group-hover:opacity-100 aria-expanded:opacity-100 md:opacity-0"
                >
                  <DotsThreeIcon />
                </IconButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-48">
                <DropdownMenuItem
                  variant="destructive"
                  onSelect={() => setPendingDelete(item)}
                >
                  <TrashIcon />
                  Ta bort
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <header className="flex h-14 shrink-0 items-center gap-1 px-3">
        <Link to="/" className="mr-auto min-w-0 px-1">
          <Logo textClassName="truncate" />
        </Link>
        <IconButton
          aria-label={search === null ? "Sök bland chattar" : "Stäng sökning"}
          onClick={() => setSearch(search === null ? "" : null)}
        >
          {search === null ? <MagnifyingGlassIcon /> : <XIcon />}
        </IconButton>
        <IconButton
          aria-label="Stäng sidopanelen"
          shortcut={SIDEBAR_SHORTCUT}
          onClick={() => setOpen(false)}
        >
          <SidebarSimpleIcon />
        </IconButton>
      </header>
      <nav
        aria-label="Chattar och kurser"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-4"
      >
        {search !== null ? (
          <Input
            autoFocus
            type="search"
            aria-label="Sök bland chattar"
            placeholder="Sök bland chattar"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.stopPropagation();
                setSearch(null);
              }
            }}
          />
        ) : (
          <>
            <RouterLinkButton
              to="/chatt"
              variant="ghost"
              className="h-9 w-full justify-start rounded-md bg-secondary px-2.5 text-sm font-normal hover:bg-hover"
              onClick={closeDrawer}
            >
              <NotePencilIcon />
              Ny chatt
            </RouterLinkButton>
            <SidebarCourses onNavigate={closeDrawer} />
          </>
        )}
        <h3 className="mt-5 px-2.5 py-2 text-sm font-medium text-muted-foreground">
          {query ? "Sökresultat" : "Senaste"}
        </h3>
        {body}
      </nav>
      <footer className="shrink-0 p-1.5">
        {isSignedIn ? (
          <UserDropdown sidebar />
        ) : (
          <>
            <p className="px-2.5 py-1 text-xs text-muted-foreground">
              Logga in för att spara chattar på ditt konto.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-1 px-1 py-2">
              <AuthActions />
              <ChatSettingsMenu />
            </div>
          </>
        )}
      </footer>
      <DialogPresence>
        {pendingDelete && (
          <ConfirmDialog
            title="Radera chatten?"
            confirmLabel="Radera"
            isPending={deleting}
            onConfirm={() => void confirmDelete()}
            onCancel={() => setPendingDelete(null)}
          >
            "{pendingDelete.title}" raderas permanent och kan inte ångras.
          </ConfirmDialog>
        )}
      </DialogPresence>
    </div>
  );
}

function RowTitle({ conversation }: { conversation: Conversation }) {
  const liveTitle = useChatStore((s) =>
    s.currentConversationId === conversation.id && s.isConversationTitleReady
      ? s.currentConversationTitle
      : null,
  );
  const startedAt = useChatStore((s) =>
    s.titleTypesInSidebar ? s.titleTypingStartedAt : null,
  );
  if (!liveTitle) return conversation.title;
  return <TypedTitle title={liveTitle} startedAt={startedAt} />;
}
