import { useLearnMemory } from "@/queries/learn-memory";
import { Button } from "@/components/ui/button";
import type { ChatSelection } from "@/stores/chat";
import { ChatComposerOverlay } from "@/components/chat/chat-composer-overlay";
import { Link, useNavigate } from "@tanstack/react-router";
import { m } from "framer-motion";
import {
  FolderFilledIcon,
  NotePencilIcon,
  SidebarSimpleIcon,
} from "@/components/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChatDropOverlay } from "@/components/chat/chat-drop-overlay";
import { useProfile } from "@/queries/profile";
import { ChatInput, type ChatInputApi } from "@/components/chat/chat-input";
import { ScrollToBottomButton } from "@/components/chat/scroll-to-bottom-button";
import {
  ChatMessages,
  type ChatTranscriptApi,
} from "@/components/chat/chat-messages";
import "@/components/chat/chat.css";
import { RouterLinkButton } from "@/components/shared/router-link";
import { useLearnChat } from "@/hooks/use-chat";
import { loadConversation } from "@/hooks/use-conversation-list";
import { normalizeClipboardFile } from "@/lib/chat-attachments";
import { useChatStore, useChatStoreApi, type Message } from "@/stores/chat";
import { useStudyCourse } from "@/queries/study-courses";
import {
  useLearnSidebar,
  useVisibleSidebarWidth,
} from "@/stores/learn-sidebar";
import { CourseHome } from "./course-home";
import { SIDEBAR_SHORTCUT } from "./sidebar-shortcut";
import { useSelectedModel } from "@/stores/settings";
import { IconButton } from "@/components/shared/icon-button";
import { Spinner } from "@/components/ui/spinner";

const PENDING_REPLY_ID = "pending-reply";

const REPLY_POLL_MS = 2500;
const REPLY_POLL_ATTEMPTS = 60;

const REPLY_WINDOW_MS = 3 * 60 * 1000;

function isAwaitingReply(messages: Message[]): boolean {
  const last = messages.at(-1);
  if (last?.role !== "user" || !last.createdAt) return false;
  return Date.now() - new Date(last.createdAt).getTime() < REPLY_WINDOW_MS;
}

const pendingReply = (): Message => ({
  id: PENDING_REPLY_ID,
  role: "assistant",
  content: "",
  status: { step: "pending", message: "Svaret skrivs fortfarande..." },
});

export function LearnChat({
  conversationId,
  courseId = null,
}: {
  conversationId: string | null;

  courseId?: string | null;
}) {
  const { firstName } = useProfile();
  const welcomeHeading = firstName
    ? `Kul att se dig, ${firstName}.`
    : "Vad vill du lära dig idag?";
  const chatStore = useChatStoreApi();
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<ChatInputApi>(null);
  const transcriptRef = useRef<ChatTranscriptApi>(null);

  const hasMessages = useChatStore((s) => s.messages.length > 0);
  const keepRowsMounted = useChatStore(
    (s) =>
      s.messages.length <= 12 &&
      s.messages.reduce(
        (length, message) => length + message.content.length,
        0,
      ) <= 20_000,
  );
  const memory = useLearnMemory();
  const memoryDisabled = useChatStore((s) => s.memoryDisabled);
  const currentId = useChatStore((s) => s.currentConversationId);

  const { selectedModelId, selectedEffort } = useSelectedModel();
  const { send, cancelGeneration } = useLearnChat();
  const sidebar = useLearnSidebar();
  const visibleWidth = useVisibleSidebarWidth(sidebar.open);
  const [selection, setSelection] = useState<{
    id: typeof conversationId;
    quote?: ChatSelection;
  }>({ id: conversationId });
  const activeSelection =
    selection.id === currentId ? selection.quote : undefined;
  const setQuote = useCallback(
    (quote?: ChatSelection) =>
      setSelection({ id: chatStore.getState().currentConversationId, quote }),
    [chatStore],
  );
  const [isOverDrop, setIsOverDrop] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const [transcriptKey, setTranscriptKey] = useState(0);
  const [loadFailure, setLoadFailure] = useState<{
    id: string;
    reason: "missing" | "error";
  } | null>(null);

  const loadState =
    !conversationId || currentId === conversationId
      ? "ready"
      : loadFailure?.id === conversationId
        ? loadFailure.reason
        : "loading";

  const pinFrame = useRef<number | null>(null);
  const pinToBottom = useCallback(() => {
    if (pinFrame.current !== null) cancelAnimationFrame(pinFrame.current);
    pinFrame.current = requestAnimationFrame(() => {
      pinFrame.current = null;
      transcriptRef.current?.scrollToBottom("auto");
    });
  }, []);
  useEffect(
    () => () => {
      if (pinFrame.current !== null) cancelAnimationFrame(pinFrame.current);
    },
    [],
  );

  useEffect(() => {
    const state = chatStore.getState();
    if (
      state.currentConversationId === conversationId &&
      (conversationId !== null || state.currentCourseId === courseId)
    )
      return;

    chatStore.getState().clearChat();
    inputRef.current?.discardAttachments();
    if (!conversationId) {
      chatStore.setState({ currentCourseId: courseId });
      requestAnimationFrame(() => inputRef.current?.focus());
      return;
    }

    let cancelled = false;

    const pollForReply = async () => {
      for (let attempt = 0; attempt < REPLY_POLL_ATTEMPTS; attempt++) {
        await new Promise((r) => setTimeout(r, REPLY_POLL_MS));
        if (cancelled) return;
        const next = await loadConversation(conversationId).catch(() => null);
        if (cancelled) return;
        if (next && !isAwaitingReply(next.messages)) {
          chatStore.setState({ messages: next.messages });
          pinToBottom();
          return;
        }
      }

      if (!cancelled)
        chatStore.setState((s) => ({
          messages: s.messages.filter((m) => m.id !== PENDING_REPLY_ID),
        }));
    };

    loadConversation(conversationId)
      .then((conversation) => {
        if (cancelled) return;
        if (!conversation) {
          setLoadFailure({ id: conversationId, reason: "missing" });
          return;
        }
        const pending = isAwaitingReply(conversation.messages);
        chatStore.setState({
          messages: pending
            ? [...conversation.messages, pendingReply()]
            : conversation.messages,
          currentConversationId: conversationId,
          currentCourseId: conversation.courseId,
          memoryDisabled: conversation.memoryDisabled ?? false,
          currentConversationTitle: conversation.title,
          isConversationTitleReady: true,

          titleTypingStartedAt: performance.now(),
          titleTypesInSidebar: false,
          savedScrollPosition: null,
        });
        setTranscriptKey((n) => n + 1);
        pinToBottom();
        if (pending) void pollForReply();
      })
      .catch(() => {
        if (!cancelled) setLoadFailure({ id: conversationId, reason: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [chatStore, conversationId, courseId, pinToBottom]);

  const onCourseHomeRef = useRef(false);
  useEffect(() => {
    onCourseHomeRef.current = !!courseId && !hasMessages;
  });

  const conversationIdRef = useRef(conversationId);
  useEffect(() => {
    conversationIdRef.current = conversationId;
  });
  useEffect(
    () =>
      chatStore.subscribe((s, prev) => {
        if (
          conversationIdRef.current === null &&
          !prev.currentConversationId &&
          s.currentConversationId
        ) {
          void navigate({
            to: "/chatt/$conversationId",
            params: { conversationId: s.currentConversationId },
            replace: true,
          });
        }
      }),
    [chatStore, navigate],
  );

  const submit = useCallback(
    async (
      text: string,
      context?: ChatSelection,
      attachments = inputRef.current?.getAttachments() ?? [],
    ) => {
      requestAnimationFrame(() =>
        transcriptRef.current?.scrollUserMessageToTop(),
      );
      await send(text, attachments, {
        modelId: selectedModelId,
        effort: selectedEffort,
        selectionContext: context?.text,
        surrounding: context?.surrounding,
      });
    },
    [send, selectedModelId, selectedEffort],
  );

  function handleSend() {
    const input = inputRef.current;
    const text = (input?.getText() ?? "").trim();
    const attachments = input?.getAttachments() ?? [];
    if ((!text.trim() && !attachments.length) || chatStore.getState().isLoading)
      return;
    const context = activeSelection;
    input?.setText("");
    input?.clearAttachments();
    setQuote(undefined);
    void submit(text, context, attachments);
  }

  function handleCancel() {
    const cancelled = cancelGeneration();
    if (!cancelled) return;
    if (!activeSelection && cancelled.quote) setQuote(cancelled.quote);
    inputRef.current?.setText(cancelled.content);
    inputRef.current?.setAttachments(cancelled.attachments);
    inputRef.current?.focus();
  }

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let depth = 0;

    const hasFiles = (e: DragEvent) =>
      !onCourseHomeRef.current && !!e.dataTransfer?.types.includes("Files");
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      setIsOverDrop(true);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const onLeave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setIsOverDrop(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setIsOverDrop(false);
      inputRef.current?.addFiles(Array.from(e.dataTransfer?.files ?? []));
    };
    const onPaste = (e: ClipboardEvent) => {
      const files = Array.from(e.clipboardData?.files ?? []);
      if (!files.length) return;
      e.preventDefault();
      inputRef.current?.addFiles(files.map(normalizeClipboardFile));
    };
    root.addEventListener("dragenter", onEnter);
    root.addEventListener("dragover", onOver);
    root.addEventListener("dragleave", onLeave);
    root.addEventListener("drop", onDrop);
    document.addEventListener("paste", onPaste, true);
    return () => {
      root.removeEventListener("dragenter", onEnter);
      root.removeEventListener("dragover", onOver);
      root.removeEventListener("dragleave", onLeave);
      root.removeEventListener("drop", onDrop);
      document.removeEventListener("paste", onPaste, true);
    };
  }, []);

  function scrollToLatest() {
    transcriptRef.current?.scrollToBottom("smooth");
  }

  const updateScrollDistance = useCallback((distance: number) => {
    if (distance > 160) setShowScrollBottom(true);
    else if (distance < 80) setShowScrollBottom(false);
  }, []);

  function onScroll(e: React.UIEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    updateScrollDistance(el.scrollHeight - (el.scrollTop + el.clientHeight));
  }

  const welcome = !hasMessages && !courseId;
  const input = (
    <ChatInput
      ref={inputRef}
      welcome={welcome}
      placeholder="Fråga LiU Tentor"
      courseMentions
      selectionContext={activeSelection?.text}
      onSend={handleSend}
      onCancel={handleCancel}
      onClearSelectionContext={() => setQuote(undefined)}
    />
  );

  let body;
  if (loadState === "loading") {
    body = (
      <div
        role="status"
        className="flex flex-1 items-center justify-center gap-2 text-sm text-muted-foreground"
      >
        <Spinner />
        <span>Laddar konversation...</span>
      </div>
    );
  } else if (loadState === "missing" || loadState === "error") {
    body = (
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm text-muted-foreground">
          {loadState === "missing"
            ? "Chatten finns inte, eller så har den raderats."
            : "Kunde inte öppna chatten."}
        </p>
        <RouterLinkButton variant="outline" to="/chatt">
          Starta en ny chatt
        </RouterLinkButton>
      </div>
    );
  } else if (!hasMessages && courseId) {
    body = <CourseHome courseId={courseId} input={input} />;
  } else if (!hasMessages) {
    body = (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pt-16 pb-24">
        <div className="my-auto flex shrink-0 flex-col gap-8">
          <h1 className="px-5 text-center text-2xl font-medium text-balance wrap-anywhere">
            {welcomeHeading}
          </h1>
          {input}
        </div>
      </div>
    );
  } else {
    body = (
      <>
        <m.div
          key={transcriptKey}
          ref={scrollRef}
          className="chat-scroll chat-transcript-scroll relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain"
          onScroll={onScroll}
        >
          <ChatMessages
            ref={transcriptRef}
            scrollRef={scrollRef}
            className="pt-20"
            onReplyToSelection={setQuote}
            onComment={(comment) => inputRef.current?.appendComment(comment)}
            onScrollDistanceChange={updateScrollDistance}
            keepRowsMounted={keepRowsMounted}
          />
        </m.div>
        <ChatComposerOverlay>
          <ScrollToBottomButton
            visible={showScrollBottom}
            onClick={scrollToLatest}
          />
          {input}
        </ChatComposerOverlay>
      </>
    );
  }

  return (
    <div
      ref={rootRef}
      className="learn-chat relative flex h-full w-full flex-col overflow-hidden bg-background"
    >
      {isOverDrop && <ChatDropOverlay />}

      <m.div
        className="relative flex min-h-0 flex-1 flex-col bg-background"
        style={{
          marginLeft: sidebar.inline ? visibleWidth : 0,
        }}
      >
        <div className="pointer-events-none absolute top-0 left-0 z-20 flex h-14 items-center gap-1 px-2">
          {(sidebar.inline || !sidebar.open) && (
            <HeaderButton
              icon={SidebarSimpleIcon}
              label={sidebar.open ? "Stäng sidopanelen" : "Öppna sidopanelen"}
              shortcut={SIDEBAR_SHORTCUT}
              onClick={() => sidebar.setOpen(!sidebar.open)}
            />
          )}
          {(!sidebar.open || !sidebar.inline) && (
            <HeaderButton
              icon={NotePencilIcon}
              label="Ny chatt"
              onClick={() => {
                const course = chatStore.getState().currentCourseId;
                void navigate(
                  course
                    ? {
                        to: "/chatt/kurs/$courseId",
                        params: { courseId: course },
                      }
                    : { to: "/chatt" },
                );
              }}
            />
          )}
          {loadState === "ready" && <CourseCrumb courseId={courseId} />}
        </div>

        {loadState === "ready" &&
          (memoryDisabled || (memory.data && !hasMessages && !currentId)) && (
            <Button
              size="sm"
              variant={memoryDisabled ? "secondary" : "ghost"}
              className="absolute top-3 right-2 z-20 rounded-full text-xs"
              aria-pressed={memoryDisabled}
              title="Chatten sparas i historiken men använder eller sparar inga minnen."
              disabled={hasMessages || !!currentId}
              onClick={() =>
                chatStore.setState({ memoryDisabled: !memoryDisabled })
              }
            >
              Utan minne
            </Button>
          )}
        {body}
      </m.div>
    </div>
  );
}

function HeaderButton({
  icon: Icon,
  label,
  shortcut,
  onClick,
}: {
  icon?: React.ElementType;
  label: string;
  shortcut?: string;
  onClick: () => void;
}) {
  return (
    <IconButton
      variant="ghost"
      className="pointer-events-auto"
      aria-label={label}
      shortcut={shortcut}
      onClick={onClick}
    >
      {Icon && <Icon />}
    </IconButton>
  );
}

function CourseCrumb({ courseId }: { courseId: string | null }) {
  const currentCourseId = useChatStore((s) => s.currentCourseId);
  const { course } = useStudyCourse(courseId ?? currentCourseId);
  if (!course) return null;
  return (
    <Link
      to="/chatt/kurs/$courseId"
      params={{ courseId: course.id }}
      className="pointer-events-auto flex max-w-[min(12rem,30vw)] shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-sm text-muted-foreground transition-colors hover:bg-accent/70 hover:text-foreground"
    >
      <FolderFilledIcon className="size-3.5 shrink-0 text-brand" />
      <span className="truncate">{course.name}</span>
    </Link>
  );
}
