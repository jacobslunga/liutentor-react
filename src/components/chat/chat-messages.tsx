import {
  CaretDownIcon,
  CheckIcon,
  CircleNotchIcon,
  CopyIcon,
  FileTextIcon,
  GlobeIcon,
  ImageIcon,
} from "@/components/icons";
import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type Ref,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import { useShallow } from "zustand/react/shallow";
import { useChatMarkdownReady } from "@/hooks/use-chat-markdown";
import {
  defaultRangeExtractor,
  useVirtualizer,
  type Range as VirtualRange,
} from "@tanstack/react-virtual";
import {
  hidePendingMath,
  renderCachedChatMarkdown,
  renderChatMarkdownBlocks,
  rangeToMarkdown,
  stripCitationMarkers,
} from "@/lib/chat-markdown";
import { splitCourseMentions } from "@/lib/course-mentions";
import {
  CourseFilePreview,
  type PreviewFile,
} from "@/components/learn/course-file-preview";
import { useQuery } from "@tanstack/react-query";
import { courseFilesQuery } from "@/queries/study-courses";
import type { CourseFile } from "@/lib/study-courses";
import { formatFileSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/shared/icon-button";
import {
  useChatStore,
  useChatStoreApi,
  type ChatAttachment,
  type ChatSelection,
  type ChatScrollPosition,
  type MessageSource,
} from "@/stores/chat";
import { SelectionPopover } from "./selection-popover";
import { SelectionQuote } from "./selection-quote";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/shared/router-link";

type WebSource = Extract<MessageSource, { url: string }>;

function sourceLabel(source: WebSource): string {
  try {
    const host = new URL(source.url).hostname.replace(/^www\./, "");
    return host;
  } catch {
    return source.title || source.url;
  }
}

export interface ChatTranscriptApi {
  scrollToBottom: (behavior?: ScrollBehavior) => void;
  scrollUserMessageToTop: () => void;
  restoreScroll: () => void;
  persistScrollPosition: () => void;
}

interface ChatMessagesProps {
  ref?: Ref<ChatTranscriptApi>;
  scrollRef: RefObject<HTMLElement | null>;
  className?: string;
  onReplyToSelection: (quote: ChatSelection) => void;
  onComment: (comment: string) => void;
  onScrollDistanceChange?: (distance: number) => void;
}

const allRows = (range: VirtualRange) =>
  Array.from({ length: range.count }, (_, index) => index);

export function ChatMessages({
  ref,
  scrollRef,
  className,
  onReplyToSelection,
  onComment,
  onScrollDistanceChange,
}: ChatMessagesProps) {
  const chatStore = useChatStoreApi();
  const [preview, setPreview] = useState<PreviewFile | null>(null);
  const courseId = useChatStore((s) => s.currentCourseId);
  const { data: files } = useQuery({
    ...courseFilesQuery(courseId ?? ""),
    enabled: !!courseId,
  });
  const ids = useChatStore(useShallow((s) => s.messages.map((m) => m.id)));
  const keepRowsMounted = useChatStore(
    (s) =>
      s.messages.length <= 12 &&
      s.messages.reduce((total, m) => total + m.content.length, 0) <= 20_000,
  );
  const [initialPosition] = useState(
    () => chatStore.getState().savedScrollPosition,
  );
  const [reserve, setReserve] = useState(initialPosition?.reserve ?? 0);
  const reserveRef = useRef(reserve);
  const [paddingTop, setPaddingTop] = useState(64);
  const [scrollElement, setScrollElement] = useState<HTMLElement | null>(null);
  const mdReady = useChatMarkdownReady();
  const rootRef = useRef<HTMLDivElement>(null);
  const scrollAnimationRef = useRef<number | null>(null);
  const pendingScroll = useRef<(() => void) | null>(null);
  const initialized = useRef(false);
  const latestPosition = useRef<Omit<
    ChatScrollPosition,
    "measurements"
  > | null>(initialPosition);
  const getItemKey = useCallback((index: number) => ids[index], [ids]);
  // TanStack Virtual owns mutable measurement state and must not be compiler-memoized.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useVirtualizer({
    count: ids.length,
    getScrollElement: () => scrollElement,
    getItemKey,
    estimateSize: () => 240,
    overscan: 5,
    // Short conversations stay measured instead of rebuilding rich
    // markdown and correcting estimated heights as the reader scrolls.
    rangeExtractor: keepRowsMounted ? allRows : defaultRangeExtractor,
    gap: 4,
    scrollMargin: paddingTop,
    scrollPaddingStart: 80,
    initialOffset: initialPosition?.offset ?? 0,
    initialMeasurementsCache: initialPosition?.measurements,
    anchorTo: "start",
    followOnAppend: false,
    // Resizing rich markdown can trigger another resize during measurement.
    useAnimationFrameWithResizeObserver: true,
  });
  useEffect(() => {
    // The parent's DOM ref is attached after the child's layout effects.
    const frame = requestAnimationFrame(() =>
      setScrollElement(scrollRef.current),
    );
    return () => cancelAnimationFrame(frame);
  }, [scrollRef]);
  const [popover, setPopover] = useState<{
    range: Range;
    quote: ChatSelection;
  } | null>(null);
  const firstMessageId = ids[0];
  const previousFirstMessageId = useRef(firstMessageId);
  const [measurementVersion, setMeasurementVersion] = useState(0);
  const measureRow = useCallback(
    (node: HTMLDivElement | null) => virtualizer.measureElement(node),
    // Changing the ref remeasures rows that stayed mounted after a cache reset.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [virtualizer, measurementVersion],
  );
  useLayoutEffect(() => {
    if (previousFirstMessageId.current === firstMessageId) return;
    previousFirstMessageId.current = firstMessageId;
    initialized.current = false;
    latestPosition.current = null;
    pendingScroll.current = null;
    reserveRef.current = 0;
    setReserve(0);
    setPopover(null);
    if (scrollAnimationRef.current !== null) {
      cancelAnimationFrame(scrollAnimationRef.current);
      scrollAnimationRef.current = null;
    }
  }, [firstMessageId]);

  // Keep correcting an explicit destination while newly mounted rows are measured.
  // The operation ends once settled; later streaming never follows the bottom.
  const scrollToTarget = useCallback(
    (target: () => number | null, behavior: ScrollBehavior) => {
      const el = scrollRef.current;
      if (!el) return;
      if (scrollAnimationRef.current !== null) {
        cancelAnimationFrame(scrollAnimationRef.current);
        scrollAnimationRef.current = null;
      }
      const startTop = el.scrollTop;
      const startedAt = performance.now();
      const duration =
        behavior === "smooth" &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 400
          : 0;
      let settled = 0;
      let previous: number | null = null;
      const animate = (now: number) => {
        const destination = target();
        if (destination === null) {
          scrollAnimationRef.current = null;
          return;
        }
        const progress = duration
          ? Math.min((now - startedAt) / duration, 1)
          : 1;
        const eased = 1 - (1 - progress) ** 3;
        const next = Math.max(
          0,
          Math.min(destination, el.scrollHeight - el.clientHeight),
        );
        virtualizer.scrollToOffset(startTop + (next - startTop) * eased);
        settled =
          progress === 1 &&
          previous !== null &&
          Math.abs(previous - next) < 1 &&
          Math.abs(el.scrollTop - next) < 1
            ? settled + 1
            : 0;
        previous = next;
        if (settled < 3 && now - startedAt < 1200) {
          scrollAnimationRef.current = requestAnimationFrame(animate);
        } else {
          scrollAnimationRef.current = null;
        }
      };
      scrollAnimationRef.current = requestAnimationFrame(animate);
    },
    [scrollRef, virtualizer],
  );

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = "smooth") => {
      const run = () =>
        scrollToTarget(() => {
          const el = scrollRef.current;
          return el ? el.scrollHeight - el.clientHeight : null;
        }, behavior);
      if (!rootRef.current || !virtualizer.scrollElement)
        pendingScroll.current = run;
      else run();
    },
    [scrollRef, scrollToTarget, virtualizer],
  );

  useEffect(
    () => () => {
      if (scrollAnimationRef.current !== null)
        cancelAnimationFrame(scrollAnimationRef.current);
    },
    [],
  );

  const restoreScroll = useCallback(
    (saved = chatStore.getState().savedScrollPosition) => {
      if (
        !saved ||
        saved.firstMessageId !== chatStore.getState().messages[0]?.id
      ) {
        scrollToBottom("auto");
        return;
      }
      reserveRef.current = saved.reserve;
      setReserve(saved.reserve);
      const run = () => {
        const index = chatStore
          .getState()
          .messages.findIndex((m) => m.id === saved.anchorId);
        virtualizer.scrollToOffset(saved.offset);
        scrollToTarget(() => {
          if (index < 0) return saved.offset;
          const item = virtualizer
            .getVirtualItems()
            .find((item) => item.index === index);
          if (item) return item.start + saved.anchorOffset;
          const offset = virtualizer.getOffsetForIndex(index, "start");
          return offset ? offset[0] + 80 + saved.anchorOffset : saved.offset;
        }, "auto");
      };
      if (!rootRef.current || !virtualizer.scrollElement)
        pendingScroll.current = run;
      else run();
    },
    [chatStore, scrollToBottom, scrollToTarget, virtualizer],
  );

  const scrollUserMessageToTop = useCallback(() => {
    const run = () => {
      const parent = scrollRef.current;
      if (!parent) return;
      const messages = chatStore.getState().messages;
      const index = messages.findLastIndex((m) => m.role === "user");
      if (index < 0) return;
      const firstQuestion =
        messages.filter((m) => m.role === "user").length === 1;
      const visibleHeight =
        parent.clientHeight -
        parseFloat(getComputedStyle(parent).paddingBottom);
      reserveRef.current = firstQuestion ? 0 : Math.max(visibleHeight - 120, 0);
      setReserve(reserveRef.current);
      scrollToTarget(() => {
        if (firstQuestion) return 0;
        const item = virtualizer
          .getVirtualItems()
          .find((item) => item.index === index);
        if (item) {
          const nextReserve = Math.max(visibleHeight - item.size - 4 - 40, 0);
          if (nextReserve !== reserveRef.current) {
            reserveRef.current = nextReserve;
            setReserve(nextReserve);
          }
          return item.start - 80;
        }
        return virtualizer.getOffsetForIndex(index, "start")?.[0] ?? null;
      }, "smooth");
    };
    if (!rootRef.current || !virtualizer.scrollElement)
      pendingScroll.current = run;
    else run();
  }, [chatStore, scrollRef, scrollToTarget, virtualizer]);

  const captureScrollPosition = useCallback(() => {
    const el = scrollRef.current;
    const messages = chatStore.getState().messages;
    if (!el || !el.clientHeight || !rootRef.current || !messages.length) return;
    const items = virtualizer.getVirtualItems();
    const anchor =
      items.find((item) => item.end > el.scrollTop) ?? items.at(-1);
    // A conversation replacement can unmount the old transcript in the same commit.
    if (!items.length || items[0].key !== messages[items[0].index]?.id) return;
    latestPosition.current = {
      offset: el.scrollTop,
      anchorId: anchor ? (messages[anchor.index]?.id ?? null) : null,
      anchorOffset: anchor ? el.scrollTop - anchor.start : 0,
      width: rootRef.current.clientWidth,
      reserve: reserveRef.current,
      firstMessageId: messages[0].id,
    };
  }, [chatStore, scrollRef, virtualizer]);

  const saveCapturedPosition = useCallback(() => {
    const saved = latestPosition.current;
    if (
      saved &&
      saved.firstMessageId === chatStore.getState().messages[0]?.id
    ) {
      // Copy the measurement cache only when saving, never on every scroll.
      chatStore.setState({
        savedScrollPosition: {
          ...saved,
          measurements: virtualizer.takeSnapshot(),
        },
      });
    }
  }, [chatStore, virtualizer]);

  const persistScrollPosition = useCallback(() => {
    captureScrollPosition();
    saveCapturedPosition();
  }, [captureScrollPosition, saveCapturedPosition]);

  useImperativeHandle(
    ref,
    () => ({
      scrollToBottom,
      scrollUserMessageToTop,
      restoreScroll,
      persistScrollPosition,
    }),
    [
      scrollToBottom,
      scrollUserMessageToTop,
      restoreScroll,
      persistScrollPosition,
    ],
  );

  useEffect(() => {
    if (!mdReady || !scrollElement || !firstMessageId || initialized.current)
      return;
    initialized.current = true;
    if (pendingScroll.current) {
      const run = pendingScroll.current;
      pendingScroll.current = null;
      run();
      return;
    }
    if (
      chatStore.getState().isLoading &&
      chatStore.getState().savedScrollPosition === null
    ) {
      requestAnimationFrame(scrollUserMessageToTop);
    } else {
      requestAnimationFrame(() => restoreScroll(initialPosition));
    }
  }, [
    chatStore,
    firstMessageId,
    initialPosition,
    mdReady,
    restoreScroll,
    scrollElement,
    scrollUserMessageToTop,
  ]);

  useLayoutEffect(() => {
    if (!mdReady || !scrollElement) return;
    const root = rootRef.current;
    const el = scrollRef.current;
    if (!root || !el) return;
    el.style.overflowAnchor = "none";
    let width = root.clientWidth;
    let previousHeight = el.scrollHeight;
    let resizeFromBottom: boolean | null = null;
    const previousAdjustment =
      virtualizer.shouldAdjustScrollPositionOnItemSizeChange;
    if (initialPosition && initialPosition.width !== width) {
      virtualizer.measure();
      setMeasurementVersion((version) => version + 1);
    }
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    let resizeAnchor: {
      key: string | number | bigint;
      index: number;
      relative: number;
    } | null = null;
    const observer = new ResizeObserver(() => {
      setPaddingTop(Number.parseFloat(getComputedStyle(root).paddingTop) || 0);
      const oldHeight = previousHeight;
      previousHeight = el.scrollHeight;
      if (width === root.clientWidth) return;
      if (resizeFromBottom === null) {
        resizeFromBottom = oldHeight - el.clientHeight - el.scrollTop < 80;
        // The resize observer below owns the reading position during a drag.
        virtualizer.shouldAdjustScrollPositionOnItemSizeChange = () => false;
        if (scrollAnimationRef.current !== null) {
          cancelAnimationFrame(scrollAnimationRef.current);
          scrollAnimationRef.current = null;
        }
      }
      const items = virtualizer.getVirtualItems();
      const anchor = items.find((item) => item.end > el.scrollTop);
      if (!resizeAnchor && anchor) {
        resizeAnchor = {
          key: anchor.key,
          index: anchor.index,
          relative: el.scrollTop - anchor.start,
        };
      }
      width = root.clientWidth;
      if (resizeFromBottom)
        el.scrollTop = Math.max(0, el.scrollHeight - el.clientHeight);
      // Let text reflow during the drag, then restore the original reading
      // position once. Repeated scroll corrections fight changing row heights.
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        // Visible rows measure themselves during a drag. Invalidate offscreen
        // estimates only once, when the final column width is known.
        if (!keepRowsMounted) {
          virtualizer.measure();
          setMeasurementVersion((version) => version + 1);
        }
        const saved = resizeAnchor;
        const fromBottom = resizeFromBottom;
        resizeAnchor = null;
        resizeFromBottom = null;
        virtualizer.shouldAdjustScrollPositionOnItemSizeChange =
          previousAdjustment;
        if (fromBottom) {
          scrollToBottom("auto");
          return;
        }
        if (!saved) return;
        scrollToTarget(() => {
          const item = virtualizer
            .getVirtualItems()
            .find((item) => item.key === saved.key);
          if (item) return item.start + saved.relative;
          const offset = virtualizer.getOffsetForIndex(saved.index, "start");
          return offset ? offset[0] + 80 + saved.relative : null;
        }, "auto");
      }, 120);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      clearTimeout(resizeTimer);
      virtualizer.shouldAdjustScrollPositionOnItemSizeChange =
        previousAdjustment;
    };
  }, [
    initialPosition,
    keepRowsMounted,
    mdReady,
    scrollElement,
    scrollRef,
    scrollToBottom,
    scrollToTarget,
    virtualizer,
  ]);

  // Use the last committed snapshot: descendant removal can clamp scrollTop
  // before a parent's unmount cleanup runs.
  useLayoutEffect(() => () => saveCapturedPosition(), [saveCapturedPosition]);

  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (mdReady && el) {
      captureScrollPosition();
      onScrollDistanceChange?.(
        el.scrollHeight - el.clientHeight - el.scrollTop,
      );
    }
  });

  useEffect(() => {
    const el = scrollRef.current;
    const stop = () => {
      pendingScroll.current = null;
      if (scrollAnimationRef.current !== null)
        cancelAnimationFrame(scrollAnimationRef.current);
      scrollAnimationRef.current = null;
    };
    el?.addEventListener("wheel", stop, { passive: true });
    el?.addEventListener("touchstart", stop, { passive: true });
    el?.addEventListener("pointerdown", stop);
    el?.addEventListener("scroll", captureScrollPosition, { passive: true });
    return () => {
      el?.removeEventListener("wheel", stop);
      el?.removeEventListener("touchstart", stop);
      el?.removeEventListener("pointerdown", stop);
      el?.removeEventListener("scroll", captureScrollPosition);
    };
  }, [captureScrollPosition, scrollRef]);

  function onMouseUp() {
    setTimeout(() => {
      const selection = window.getSelection();
      if (!selection?.toString().trim() || !selection.rangeCount)
        return setPopover(null);
      const range = selection.getRangeAt(0);
      // Focusing the comment input can clear the browser selection.
      const rect = range.getClientRects()[0];
      if (!rect || !rootRef.current?.contains(range.commonAncestorContainer))
        return;
      const text = rangeToMarkdown(range);
      if (!text) return;
      const start = range.startContainer;
      const prose = (
        start instanceof Element ? start : start.parentElement
      )?.closest(".chat-prose");
      if (
        !prose?.closest('[data-role="assistant"]') ||
        !prose.contains(range.endContainer)
      )
        return;
      const before = document.createRange();
      before.selectNodeContents(prose);
      before.setEnd(range.startContainer, range.startOffset);
      const after = document.createRange();
      after.selectNodeContents(prose);
      after.setStart(range.endContainer, range.endOffset);
      const surrounding = JSON.stringify({
        before: rangeToMarkdown(before).slice(-1800),
        after: rangeToMarkdown(after).slice(0, 1800),
      });
      setPopover({
        range: range.cloneRange(),
        quote: { text, surrounding },
      });
    }, 0);
  }

  if (!mdReady) {
    return (
      <div
        role="status"
        className={cn(
          "flex flex-1 items-center justify-center gap-2 px-4 py-20 text-sm text-muted-foreground",
          className,
        )}
      >
        <CircleNotchIcon className="size-5 animate-spin" />
        <span>Laddar konversation...</span>
      </div>
    );
  }

  return (
    <>
      <div
        ref={rootRef}
        className={cn(
          "chat-column chat-transcript-column mx-auto w-full min-w-0 shrink-0 px-4 sm:px-5",
          className,
        )}
        onMouseUp={onMouseUp}
        onClick={handleCodeCopy}
      >
        <div
          className="relative"
          style={
            keepRowsMounted ? undefined : { height: virtualizer.getTotalSize() }
          }
        >
          <div
            className={cn(
              "flex flex-col gap-1",
              !keepRowsMounted && "absolute inset-x-0 top-0",
            )}
            style={
              keepRowsMounted
                ? undefined
                : {
                    transform: `translateY(${(virtualizer.getVirtualItems()[0]?.start ?? paddingTop) - paddingTop}px)`,
                  }
            }
          >
            {virtualizer.getVirtualItems().map((item) => (
              <div
                key={item.key}
                data-index={item.index}
                ref={measureRow}
                style={{
                  minHeight:
                    item.index === ids.length - 1 ? reserve : undefined,
                }}
              >
                <MessageRow
                  files={files}
                  onPreview={setPreview}
                  id={ids[item.index]}
                  index={item.index}
                  isLast={item.index === ids.length - 1}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
      <CourseFilePreview file={preview} onClose={() => setPreview(null)} />
      {popover && (
        <SelectionPopover
          range={popover.range}
          onDismiss={() => setPopover(null)}
          onAttach={() => onReplyToSelection(popover.quote)}
          onComment={onComment}
        />
      )}
    </>
  );
}

// Keep the scroll container and wrap controls mounted as a fence grows.
function updateMarkdownBlock(root: HTMLDivElement, html: string) {
  const block = root.firstElementChild;
  if (block?.matches(".code-block") && root.childElementCount === 1) {
    const template = document.createElement("template");
    template.innerHTML = html;
    const next = template.content.firstElementChild;
    const pre = block.querySelector("pre");
    const nextPre = next?.querySelector("pre");
    if (
      template.content.childElementCount === 1 &&
      next?.matches(".code-block") &&
      block.querySelector(".code-lang")?.textContent ===
        next.querySelector(".code-lang")?.textContent &&
      pre &&
      nextPre &&
      pre.className === nextPre.className
    ) {
      pre.replaceChildren(...nextPre.childNodes);
      return;
    }
    root.replaceChildren(template.content);
    return;
  }
  root.innerHTML = html;
}

// Markdown replaces a block's text on every delta. Keep the arrival times
// of recent text so a later delta doesn't restart its fade.
const MarkdownBlock = memo(function MarkdownBlock({
  html,
  streaming,
}: {
  html: string;
  streaming: boolean;
}) {
  const root = useRef<HTMLDivElement>(null);
  const recent = useRef<{ start: number; time: number }[]>([]);
  const previous = useRef(0);
  const mathTimes = useRef<number[]>([]);
  useLayoutEffect(() => {
    if (root.current) updateMarkdownBlock(root.current, html);
  }, [html]);
  useLayoutEffect(() => {
    const node = root.current;
    if (
      !node ||
      !streaming ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const now = performance.now();
    function fade(element: Element, time: number) {
      element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 260,
        delay: time - now,
        easing: "ease-out",
      });
    }
    // KaTeX builds a tree of positioned spans. Fade each formula as a unit.
    const formulas = node.querySelectorAll(".katex");
    mathTimes.current.length = formulas.length;
    formulas.forEach((formula, index) => {
      const time = (mathTimes.current[index] ??= now);
      if (now - time < 260) fade(formula, time);
    });
    const text = node.textContent ?? "";
    const start = Math.min(previous.current, text.length);
    previous.current = text.length;
    const batches = (recent.current = recent.current.filter(
      (b) => now - b.time < 260 && b.start < start,
    ));
    if (start < text.length) batches.push({ start, time: now });
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    let offset = 0;
    const nodes: Text[] = [];
    while (walker.nextNode()) nodes.push(walker.currentNode as Text);
    for (const leaf of nodes) {
      const end = offset + leaf.length;
      // Wrapping newlines between table cells creates anonymous cells.
      if (
        /\S/.test(leaf.data) &&
        !leaf.parentElement?.closest(".katex, pre, code, svg")
      ) {
        for (let i = batches.length - 1; i >= 0; i--) {
          const batch = batches[i];
          if (batch.start >= end) continue;
          const part = leaf.splitText(Math.max(0, batch.start - offset));
          const span = document.createElement("span");
          part.replaceWith(span);
          span.append(part);
          fade(span, batch.time);
          if (batch.start <= offset) break;
        }
      }
      offset = end;
    }
  }, [html, streaming]);
  return <div ref={root} className="contents" />;
});

type CitationSource =
  MessageSource | { type: "course"; title: string; id: string };

function citedMarkdown(content: string, sources: CitationSource[]) {
  const text = stripCitationMarkers(content);
  if (!sources.length) return text;
  return text.replace(
    /```[\s\S]*?(?:```|$)|`[^`\n]*`|\[([^[\]\n]+?)(?:\s*(?:#page=|[,;:]?\s*(?:bild(?:er)?|slides?|sid(?:a|or)?|s|pages?|p)\.?\s*[:#]?\s*)([1-9]\d{0,4})(?:\s*[–-]\s*\d+)?)?\](?!\()/gi,
    (original, name?: string, page?: string) => {
      if (!name) return original;
      const key = name.trim().normalize().toLowerCase();
      const matches = sources.filter(
        (source) =>
          source.type &&
          source.type !== "web" &&
          source.title.normalize().toLowerCase() === key,
      );
      if (matches.length !== 1) return original;
      const index = sources.indexOf(matches[0]);
      const label = original.slice(1, -1).replace(/([\\*`_<>])/g, "\\$1");
      return `[&#91;${label}&#93;](#chat-file-${index}${page ? "-" + page : ""})`;
    },
  );
}

const MarkdownBlocks = memo(function MarkdownBlocks({
  content,
  streaming,
  sources,
}: {
  content: string;
  streaming: boolean;
  sources: CitationSource[];
}) {
  const blocks = useMemo(
    () =>
      renderChatMarkdownBlocks(
        citedMarkdown(streaming ? hidePendingMath(content) : content, sources),
      ),
    [content, sources, streaming],
  );
  return blocks.map((html, i) => (
    <MarkdownBlock key={i} html={html} streaming={streaming} />
  ));
});

const MessageRow = memo(function MessageRow({
  id,
  index,
  isLast,
  files,
  onPreview,
}: {
  files?: CourseFile[];
  onPreview: (file: PreviewFile) => void;
  id: string;
  index: number;
  isLast: boolean;
}) {
  const message = useChatStore((s) => {
    const atIndex = s.messages[index];
    return atIndex?.id === id ? atIndex : s.messages.find((m) => m.id === id);
  });
  const isStreaming = useChatStore((s) => isLast && s.isLoading);

  const sources = useMemo<CitationSource[]>(() => {
    const cited = message?.sources ?? [];
    const names = new Set(
      cited
        .filter((s) => s.type === "file")
        .map((s) => s.title.normalize().toLowerCase()),
    );
    return [
      ...cited,
      ...(files ?? [])
        .filter((f) => !names.has(f.name.normalize().toLowerCase()))
        .map((f) => ({ type: "course" as const, id: f.id, title: f.name })),
    ];
  }, [files, message?.sources]);
  if (!message) return null;

  if (message.role === "user") {
    return (
      <div
        data-role="user"
        className="group/message chat-row flex min-w-0 scroll-mt-20 flex-col items-end pt-2"
      >
        <div className="flex max-w-[85%] min-w-0 flex-col items-start gap-2 rounded-3xl bg-primary/12 px-4 py-2.5 text-chat-user-foreground sm:max-w-[75%] dark:bg-primary/20">
          {message.selectionContext && (
            <div className="line-clamp-3 border-l-2 border-foreground/30 pl-3 text-sm text-muted-foreground">
              "<SelectionQuote text={message.selectionContext} />"
            </div>
          )}
          {!!message.attachments?.length && (
            <div className="flex flex-wrap gap-1.5">
              {message.attachments.map((a) => (
                <AttachmentChip key={a.id} attachment={a} />
              ))}
            </div>
          )}
          {message.content && <CollapsibleUserText text={message.content} />}
        </div>
        <div className="mt-0.5 -mr-1.5 h-7">
          {message.content && (
            <CopyButton text={message.content} className={ACTION_REVEAL} />
          )}
        </div>
      </div>
    );
  }

  const showStatus =
    isStreaming && (!!message.status?.message || !message.content);

  return (
    <div
      data-role="assistant"
      className="group/message chat-row w-full min-w-0 pt-2 pb-4"
    >
      {showStatus && (
        <div
          role="status"
          aria-live="polite"
          className="mb-2 flex min-h-6 items-center gap-2"
        >
          <CircleNotchIcon
            aria-hidden="true"
            className="variable-spin size-4 shrink-0 text-muted-foreground"
          />
          <span className="shimmer-text text-sm">
            {message.status?.message || "Tänker…"}
          </span>
        </div>
      )}
      {message.content && (
        <div
          onClick={(event) => {
            const link = (event.target as Element).closest(
              'a[href^="#chat-file-"]',
            );
            if (!link) return;
            event.preventDefault();
            const match = link
              .getAttribute("href")
              ?.match(/^#chat-file-(\d+)(?:-([1-9]\d{0,4}))?$/);
            if (!match) return;
            const source = sources[Number(match[1])];
            if (source?.type === "file")
              onPreview({
                title: source.title,
                id: source.fileId,
                column: "openai_file_id",
                page: match[2] ? Number(match[2]) : undefined,
              });
            else if (source?.type === "course")
              onPreview({
                title: source.title,
                id: source.id,
                column: "id",
                page: match[2] ? Number(match[2]) : undefined,
              });
          }}
          className="chat-prose prose w-full max-w-none min-w-0 overflow-x-clip dark:prose-invert prose-li:marker:text-foreground [.exam-chat_&]:prose-sm"
        >
          {isLast ? (
            <MarkdownBlocks
              content={message.content}
              streaming={isStreaming}
              sources={sources}
            />
          ) : (
            <MarkdownBlock
              html={renderCachedChatMarkdown(
                citedMarkdown(message.content, sources),
              )}
              streaming={false}
            />
          )}
        </div>
      )}
      {message.content && !isStreaming && (
        <div className="mt-1 -ml-1.5">
          <CopyButton text={message.content} className={ACTION_REVEAL} />
        </div>
      )}
      {!!message.sources?.length && (
        <MessageSources sources={message.sources} onPreview={onPreview} />
      )}
      {isLast && message.content && !isStreaming && (
        <p className="mt-4 text-xs text-subtle">
          AI kan göra misstag. Dubbellkolla alltid alla svar
        </p>
      )}
    </div>
  );
});

function MessageSources({
  sources,
  onPreview,
}: {
  sources: MessageSource[];
  onPreview: (file: PreviewFile) => void;
}) {
  const [mode, setMode] = useState<"hover" | "click" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const restoreFocus = useRef(false);
  const cancelClose = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  function scheduleClose() {
    cancelClose();
    timer.current = window.setTimeout(() => {
      setMode((current) => (current === "hover" ? null : current));
    }, 180);
  }

  const grouped = sources.length > 1;
  function renderSource(source: MessageSource, index: number) {
    const file = source.type === "file";
    const label = file ? source.title : sourceLabel(source);
    const props = {
      variant: grouped ? ("ghost" as const) : ("outline" as const),
      size: "sm" as const,
      className: grouped
        ? "w-full h-auto min-h-10 justify-start rounded-md gap-2 px-2 py-2 text-left whitespace-normal"
        : "max-w-56",
      title: source.title,
      children: (
        <>
          {file ? <FileTextIcon /> : <GlobeIcon />}
          <span className="tabular-nums">[{index + 1}]</span>
          <span className={grouped ? "min-w-0 wrap-anywhere" : "truncate"}>
            {grouped && source.title ? source.title : label}
          </span>
        </>
      ),
    };
    return file ? (
      <Button
        key={source.fileId}
        {...props}
        onClick={() => {
          setMode(null);
          onPreview({
            title: source.title,
            id: source.fileId,
            column: "openai_file_id",
          });
        }}
      />
    ) : (
      <ButtonLink
        key={source.url}
        {...props}
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
      />
    );
  }

  if (!grouped)
    return <div className="mt-2 flex">{sources.map(renderSource)}</div>;

  return (
    <Popover
      open={mode !== null}
      onOpenChange={(open) => {
        cancelClose();
        setMode(open ? "click" : null);
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="mt-2 h-8 gap-2 pl-1.5"
          onPointerEnter={(event) => {
            cancelClose();
            if (event.pointerType === "mouse")
              setMode((current) => current ?? "hover");
          }}
          onPointerLeave={scheduleClose}
          onClick={(event) => {
            if (mode === "hover") {
              event.preventDefault();
              setMode("click");
            }
          }}
        >
          <span aria-hidden className="flex -space-x-1.5">
            {sources.slice(0, 3).map((source, index) => (
              <span
                key={index}
                className={cn(
                  "grid size-5 place-items-center rounded-full ring-2 ring-background",
                  [
                    "bg-secondary text-secondary-foreground",
                    "bg-muted text-muted-foreground",
                    "bg-primary text-primary-foreground",
                  ][index],
                )}
              >
                {source.type === "file" ? (
                  <FileTextIcon className="size-3" />
                ) : (
                  <GlobeIcon className="size-3" />
                )}
              </span>
            ))}
          </span>
          {sources.length} källor
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        side="top"
        collisionPadding={12}
        aria-label="Källor"
        className="max-h-[min(22rem,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-1.5rem)] gap-0 overflow-y-auto overscroll-contain p-1.5"
        onPointerEnter={cancelClose}
        onPointerLeave={scheduleClose}
        onOpenAutoFocus={(event) => {
          restoreFocus.current = mode === "click";
          if (!restoreFocus.current) event.preventDefault();
        }}
        onCloseAutoFocus={(event) => {
          if (!restoreFocus.current) event.preventDefault();
        }}
        onFocusCapture={() => {
          restoreFocus.current = true;
          setMode("click");
        }}
      >
        {sources.map(renderSource)}
      </PopoverContent>
    </Popover>
  );
}

const ACTION_REVEAL =
  "opacity-0 transition-opacity duration-150 group-hover/message:opacity-100 group-focus-within/message:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

function CopyButton({ text, className }: { text: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <IconButton
      variant="ghost"
      size="icon-sm"
      className={cn("text-muted-foreground", className)}
      aria-label={copied ? "Kopierat" : "Kopiera"}
      onClick={() => {
        navigator.clipboard.writeText(text).then(
          () => {
            setCopied(true);
            window.clearTimeout(timer.current);
            timer.current = window.setTimeout(() => setCopied(false), 1500);
          },
          () => toast.error("Kunde inte kopiera."),
        );
      }}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </IconButton>
  );
}

function CollapsibleUserText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const textRef = useRef<HTMLParagraphElement>(null);
  const collapsible = overflowing || expanded;

  useLayoutEffect(() => {
    const el = textRef.current;
    if (!el || expanded) return;
    const measure = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className="flex min-w-0 flex-col items-start gap-1">
      <p
        ref={textRef}
        className={cn(
          "overflow-hidden text-base leading-relaxed whitespace-pre-wrap text-inherit [.exam-chat_&]:text-[0.9375rem]",
          // Collapse after 6 rendered rows.
          !expanded && "line-clamp-6",
        )}
      >
        <UserText text={text} />
      </p>
      {collapsible && (
        <button
          type="button"
          className="-ml-0.5 flex size-5 items-center justify-center rounded-md text-inherit opacity-70 transition-opacity hover:opacity-100"
          aria-label={expanded ? "Visa mindre" : "Visa mer"}
          aria-expanded={expanded}
          onClick={() => {
            const el = textRef.current;
            const from = el?.offsetHeight ?? 0;
            flushSync(() => setExpanded((v) => !v));
            if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches)
              return;
            el.animate(
              [{ height: `${from}px` }, { height: `${el.offsetHeight}px` }],
              { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
            );
          }}
        >
          <CaretDownIcon
            className={cn(
              "size-4 transition-transform duration-150",
              expanded && "rotate-180",
            )}
          />
        </button>
      )}
    </div>
  );
}

function UserText({ text }: { text: string }) {
  return splitCourseMentions(text).map((part, i) =>
    part.type === "text" ? (
      part.text
    ) : (
      <span
        key={i}
        className="rounded-md bg-background px-1 py-px font-medium text-foreground"
      >
        @{part.code}
      </span>
    ),
  );
}

function AttachmentChip({ attachment }: { attachment: ChatAttachment }) {
  return (
    <div
      className={cn(
        "flex max-w-full min-w-0 animate-in items-center gap-1.5 rounded-md border bg-background px-2.5 py-1.5 text-xs duration-200 fade-in-0 slide-in-from-bottom-1",
        !attachment.active && "text-muted-foreground opacity-70",
      )}
    >
      {attachment.mediaType === "application/pdf" ? (
        <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
      ) : attachment.previewUrl ? (
        <img
          src={attachment.previewUrl}
          alt=""
          className="size-14 shrink-0 rounded-md object-cover"
        />
      ) : (
        <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
      )}
      <span className="max-w-28 truncate" title={attachment.name}>
        {attachment.name}
      </span>
      <span className="shrink-0 text-muted-foreground">
        {formatFileSize(attachment.size)}
      </span>
    </div>
  );
}

const copyTimers = new WeakMap<HTMLElement, number>();

function handleCodeCopy(e: React.MouseEvent) {
  const wrap = (e.target as HTMLElement).closest<HTMLElement>(".code-wrap");
  if (wrap) {
    const wrapped = wrap
      .closest(".code-block")
      ?.classList.toggle("code-wrapped");
    wrap.setAttribute("aria-pressed", String(!!wrapped));
    return;
  }
  const btn = (e.target as HTMLElement).closest<HTMLElement>(".code-copy");
  if (!btn) return;
  const code =
    btn.closest(".code-block")?.querySelector("pre")?.textContent ?? "";
  if (!code) return;
  navigator.clipboard.writeText(code).catch(() => {});

  const label = btn.querySelector(".code-copy-label");
  if (label) label.textContent = "Kopierad";
  btn.classList.add("copied");
  const existing = copyTimers.get(btn);
  if (existing) window.clearTimeout(existing);
  copyTimers.set(
    btn,
    window.setTimeout(() => {
      if (label) label.textContent = "Kopiera";
      btn.classList.remove("copied");
      copyTimers.delete(btn);
    }, 1500),
  );
}
