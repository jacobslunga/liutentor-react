import { DialogPresence } from "@/components/shared/dialog-presence";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { m, useReducedMotion } from "framer-motion";
import {
  EllipsisIcon,
  MessagesSquareIcon,
  FoldersIcon,
  PanelLeftIcon,
  SquarePenIcon,
  Trash2Icon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AuthActions } from "@/components/auth/auth-actions";
import { TypedTitle } from "@/components/chat/conversation-title";
import { LogoIcon } from "@/components/layout/logo-icon";
import { RouterLinkButton } from "@/components/shared/router-link";
import { useConversationList } from "@/hooks/use-conversation-list";
import { cn } from "@/lib/utils";
import type { Conversation } from "@/queries/conversations";
import { useChatStore } from "@/stores/chat";
import {
  isSidebarShortcut,
  sidebarWidth,
  RAIL_WIDTH,
  useVisibleSidebarWidth,
  useLearnSidebar,
} from "@/stores/learn-sidebar";
import { useSettingsStore } from "@/stores/settings";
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
          "fixed inset-0 z-40 bg-black/30 backdrop-blur-sm",
          !open && "pointer-events-none",
        )}
        onClick={() => setOpen(false)}
      />
      <m.aside
        aria-label="Chattar och kurser"
        aria-hidden={!open}
        inert={!open}
        className="fixed inset-y-0 left-0 z-50 w-[min(21rem,92vw)] bg-background"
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
const DEFAULT_WIDTH = 304;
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
      className="absolute inset-y-0 left-0 z-30 overflow-hidden bg-muted"
    >
      <m.div style={{ width: sidebarWidth }} className="h-full">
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
          onDoubleClick={() => setStoredWidth(DEFAULT_WIDTH)}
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
  const { open, setOpen, closeDrawer } = useLearnSidebar();
  const navigate = useNavigate();
  const { conversationId, courseId } = useParams({ strict: false });
  const activeId = conversationId ?? null;
  const [courses, setCourses] = useState(Boolean(courseId));
  const reducedMotion = useReducedMotion();
  const { conversations, groups, isPending, isError, isSignedIn, remove } =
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
  else if (!conversations.length)
    body = (
      <p className="px-3 py-2 text-sm text-muted-foreground">
        Dina chattar hamnar här.
      </p>
    );
  else
    body = (
      <div className="space-y-4">
        {groups.map((group) => (
          <section key={group.label}>
            <h3 className="px-3 pb-1 text-xs text-muted-foreground">
              {group.label}
            </h3>
            <ul className="space-y-2">
              {group.items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "group relative flex items-center rounded-lg transition-colors",
                    item.id === activeId
                      ? "bg-selected hover:bg-selected-hover"
                      : "hover:bg-hover",
                  )}
                >
                  <Link
                    to="/chatt/$conversationId"
                    params={{ conversationId: item.id }}
                    className="min-w-0 flex-1 py-2.5 pr-8 pl-3"
                    onClick={closeDrawer}
                  >
                    <p
                      className={cn(
                        "truncate text-sm text-foreground/90",
                        item.id === activeId && "text-foreground",
                      )}
                    >
                      <RowTitle conversation={item} />
                    </p>
                    {item.meta && (
                      <p className="truncate text-xs text-muted-foreground">
                        {item.meta}
                      </p>
                    )}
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
                        <EllipsisIcon />
                      </IconButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="min-w-48 shadow-none"
                    >
                      <DropdownMenuItem
                        variant="destructive"
                        onSelect={() => setPendingDelete(item)}
                      >
                        <Trash2Icon />
                        Ta bort
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    );

  return (
    <div className="flex h-full flex-col bg-muted">
      <div className="flex min-h-0 flex-1">
        <div
          style={{ width: RAIL_WIDTH }}
          className="flex shrink-0 flex-col items-center gap-5 bg-accent pb-4"
        >
          <Link
            to="/"
            className="flex h-14 items-center"
            aria-label="LiU Tentor"
          >
            <LogoIcon className="size-8" />
          </Link>
          {[
            { label: "Chattar", icon: MessagesSquareIcon, isCourses: false },
            { label: "Kurser", icon: FoldersIcon, isCourses: true },
          ].map(({ label, icon: Icon, isCourses }) => (
            <IconButton
              key={label}
              aria-label={label}
              aria-pressed={open && courses === isCourses}
              variant="ghost"
              className="size-10 aria-pressed:bg-background [&_svg]:size-5"
              onClick={() => {
                setCourses(isCourses);
                setOpen(!open || courses !== isCourses);
              }}
            >
              <Icon />
            </IconButton>
          ))}
          <div className="mt-auto">
            {isSignedIn ? <AuthActions /> : <ChatSettingsMenu />}
          </div>
        </div>
        <div
          inert={!open}
          className="flex min-w-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex h-14 shrink-0 items-center justify-between pr-2 pl-4">
            <h2 className="font-semibold">{courses ? "Kurser" : "Chattar"}</h2>
            <IconButton
              variant="ghost"
              aria-label="Stäng sidopanelen"
              shortcut={SIDEBAR_SHORTCUT}
              onClick={() => setOpen(false)}
            >
              <PanelLeftIcon />
            </IconButton>
          </div>
          <m.nav
            key={courses ? "courses" : "chats"}
            aria-label={courses ? "Kurser" : "Tidigare chattar"}
            initial={
              reducedMotion ? false : { opacity: 0, x: courses ? 14 : -14 }
            }
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4"
          >
            {courses ? (
              <SidebarCourses onNavigate={closeDrawer} />
            ) : (
              <>
                <RouterLinkButton
                  to="/chatt"
                  variant="ghost"
                  className="mb-5 h-10 w-full justify-start bg-background/80 hover:bg-hover"
                  onClick={closeDrawer}
                >
                  <SquarePenIcon />
                  Ny chatt
                </RouterLinkButton>
                {body}
              </>
            )}
            {!isSignedIn && (
              <div className="mt-6 space-y-3 px-2 [&>div]:flex-wrap">
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Chattar sparas bara i den här webbläsaren. Logga in för att
                  spara dem på ditt konto.
                </p>
                <AuthActions />
              </div>
            )}
          </m.nav>
        </div>
      </div>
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
