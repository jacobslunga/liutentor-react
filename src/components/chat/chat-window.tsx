import { ChatComposerOverlay } from "@/components/chat/chat-composer-overlay";
import { Link } from "@tanstack/react-router";
import {
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  PlusIcon,
  XIcon,
} from "@/components/icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { useExamChat } from "@/hooks/use-chat";
import { normalizeClipboardFile } from "@/lib/chat-attachments";
import { cn } from "@/lib/utils";
import {
  useChatStore,
  useChatStoreApi,
  type ChatSelection,
} from "@/stores/chat";
import { useSelectedModel } from "@/stores/settings";
import { ChatDropOverlay } from "./chat-drop-overlay";
import { ChatHistoryDialog } from "./chat-history-dialog";
import { ScrollToBottomButton } from "./scroll-to-bottom-button";
import { ChatInput, type ChatInputApi } from "./chat-input";
import { ChatMessages, type ChatTranscriptApi } from "./chat-messages";
import "./chat.css";
import { IconButton } from "@/components/shared/icon-button";

export interface ChatWindowProps {
  examId: string;
  courseCode: string;
  examUrl: string;
  solutionUrl: string | null;
  onClose: () => void;
  mobile?: boolean;
}

export default function ChatWindow({
  examId,
  courseCode,
  examUrl,
  solutionUrl,
  onClose,
  mobile = false,
}: ChatWindowProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<ChatInputApi>(null);
  const transcriptRef = useRef<ChatTranscriptApi>(null);

  const chatStore = useChatStoreApi();
  const [courseExams, setCourseExams] = useState(false);
  const conversationTitle = useChatStore((s) => s.currentConversationTitle);
  const hasMessages = useChatStore((s) => s.messages.length > 0);
  const isOpen = useChatStore((s) => s.isOpen);
  const { selectedModelId, selectedEffort } = useSelectedModel();
  const { send, cancelGeneration } = useExamChat({
    examId,
    examUrl,
    courseCode,
    solutionUrl,
  });

  const [selection, setSelection] = useState<ChatSelection>();
  const [isOverDrop, setIsOverDrop] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);

  const [initialDraft] = useState(() => {
    const { draftInput, draftAttachments } = chatStore.getState();
    return { text: draftInput, attachments: draftAttachments };
  });

  const submit = useCallback(
    async (
      text: string,
      context?: ChatSelection,
      attachments = inputRef.current?.getAttachments() ?? [],
      includeCourseExams = false,
    ) => {
      requestAnimationFrame(() =>
        transcriptRef.current?.scrollUserMessageToTop(),
      );
      await send(text, attachments, {
        modelId: selectedModelId,
        effort: selectedEffort,
        selectionContext: context?.text,
        surrounding: context?.surrounding,
        courseExams: includeCourseExams,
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
    const context = selection;
    input?.setText("");
    input?.clearAttachments();
    setSelection(undefined);
    setCourseExams(false);
    void submit(text, context, attachments, courseExams);
  }

  function handleCancel() {
    const cancelled = cancelGeneration();
    if (!cancelled) return;
    if (!selection && cancelled.quote) setSelection(cancelled.quote);
    inputRef.current?.setText(cancelled.content);
    inputRef.current?.setAttachments(cancelled.attachments);
    inputRef.current?.focus();
  }

  useEffect(
    () =>
      chatStore.subscribe((state, previous) => {
        if (
          state.currentExamId !== previous.currentExamId ||
          state.currentConversationId !== previous.currentConversationId
        ) {
          setCourseExams(false);
        }
      }),
    [chatStore],
  );

  useEffect(() => {
    const store = chatStore.getState();
    if (store.currentExamId !== examId) {
      store.clearChat();
      chatStore.setState({
        currentExamId: examId,
        pendingSelection: store.pendingSelection,
      });
      inputRef.current?.discardAttachments();
    }
  }, [chatStore, examId]);

  useEffect(() => {
    const take = () => {
      const taken = chatStore.getState().takePendingSelection();
      if (taken) {
        setSelection({ text: taken });
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };

    const frame = requestAnimationFrame(take);
    const unsubscribe = chatStore.subscribe((s, prev) => {
      if (s.pendingSelection && s.pendingSelection !== prev.pendingSelection)
        take();
    });
    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [chatStore]);

  useEffect(
    () => () => {
      chatStore.setState({
        draftInput: inputRef.current?.getText() ?? "",
        draftAttachments: inputRef.current?.getAttachments() ?? [],
      });
    },
    [chatStore],
  );

  const wasOpen = useRef(isOpen);
  useEffect(() => {
    if (isOpen) {
      const frame = requestAnimationFrame(() => {
        if (!wasOpen.current) transcriptRef.current?.restoreScroll();
        wasOpen.current = true;
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    } else {
      wasOpen.current = false;
      chatStore.getState().setHistoryOpen(false);
      transcriptRef.current?.persistScrollPosition();
    }
  }, [chatStore, isOpen]);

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
    function onKeyDown(e: KeyboardEvent) {
      if (
        e.repeat ||
        !(e.metaKey || e.ctrlKey) ||
        (e.key !== "." && e.code !== "Period")
      )
        return;
      const store = chatStore.getState();
      if (!store.isOpen) return;
      e.preventDefault();
      store.setHistoryOpen(!store.isHistoryOpen);
    }
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, [chatStore]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let depth = 0;
    const hasFiles = (e: DragEvent) =>
      !!e.dataTransfer?.types.includes("Files");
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
      if (!chatStore.getState().isOpen) return;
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
  }, [chatStore]);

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

  function startNewChat() {
    const store = chatStore.getState();
    store.clearChat();
    chatStore.setState({ currentExamId: examId });
    inputRef.current?.setText("");
    inputRef.current?.discardAttachments();
    setSelection(undefined);
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  return (
    <div
      ref={rootRef}
      className="exam-chat relative flex h-full w-full flex-col overflow-hidden bg-background"
    >
      {isOverDrop && <ChatDropOverlay />}

      <div
        className={
          mobile
            ? "viewer-header pointer-events-none absolute inset-x-0 top-0 z-20"
            : "shrink-0 border-b bg-muted/60 dark:bg-muted"
        }
      >
        <div
          className={cn(
            "pointer-events-none relative isolate flex items-center justify-between gap-2 px-3",
            mobile ? "h-12" : "h-9",
          )}
        >
          <div className="flex min-w-0 items-center gap-1">
            {mobile ? (
              <p className="truncate text-sm font-normal">
                {conversationTitle || "Chatt"}
              </p>
            ) : (
              <HeaderButton
                icon={CaretRightIcon}
                label="Stäng chatten"
                onClick={onClose}
              />
            )}
          </div>
          <div className="pointer-events-auto flex shrink-0 items-center gap-1">
            <HeaderButton
              icon={PlusIcon}
              label="Ny chatt"
              onClick={startNewChat}
            />
            <HeaderButton
              icon={ClockCounterClockwiseIcon}
              label="Historik"
              onClick={() => {
                const store = chatStore.getState();
                store.setHistoryOpen(!store.isHistoryOpen);
              }}
            />
            {mobile && (
              <IconButton
                variant="outline"
                size="icon-sm"
                aria-label="Stäng chatten"
                onClick={onClose}
              >
                <XIcon />
              </IconButton>
            )}
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className={cn(
          "chat-scroll relative flex min-h-0 min-w-0 flex-1 scrollbar-gutter-stable flex-col overflow-x-hidden overflow-y-auto overscroll-y-contain",
          hasMessages && "chat-transcript-scroll",
        )}
        onScroll={onScroll}
      >
        {hasMessages ? (
          <ChatMessages
            ref={transcriptRef}
            scrollRef={scrollRef}
            className={mobile ? "pt-20" : "pt-6"}
            onReplyToSelection={setSelection}
            onComment={(comment) => inputRef.current?.appendComment(comment)}
            onScrollDistanceChange={updateScrollDistance}
          />
        ) : (
          <div className="my-auto w-full px-5 pt-16 pb-6 text-center">
            <h2 className="text-2xl font-medium text-balance">
              Vad kan jag hjälpa till med?
            </h2>
            <Link
              to="/ai-policy"
              target="_blank"
              className="mt-3 inline-block border-b border-transparent pb-0.5 text-2xs text-muted-foreground transition-colors hover:border-muted-foreground hover:text-foreground"
            >
              Läs vår AI-policy
            </Link>
          </div>
        )}
      </div>

      <ChatComposerOverlay>
        <ScrollToBottomButton
          visible={showScrollBottom && hasMessages}
          onClick={scrollToLatest}
        />
        <ChatInput
          className="px-0 sm:px-0"
          ref={inputRef}
          initialText={initialDraft.text}
          initialAttachments={initialDraft.attachments}
          courseExamAnalysis={{
            enabled: courseExams,
            onChange: setCourseExams,
          }}
          selectionContext={selection?.text}
          onSend={handleSend}
          onCancel={handleCancel}
          onClearSelectionContext={() => setSelection(undefined)}
        />
      </ChatComposerOverlay>

      <ChatHistoryDialog
        onSelect={() => {
          setSelection(undefined);
          pinToBottom();
        }}
      />
    </div>
  );
}

function HeaderButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  onClick: () => void;
}) {
  return (
    <IconButton
      variant="ghost"
      className="pointer-events-auto"
      aria-label={label}
      onClick={onClick}
    >
      <Icon />
    </IconButton>
  );
}
