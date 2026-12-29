import {
  CircleNotchIcon,
  CursorIcon,
  UploadSimpleIcon,
} from "@/components/icons";
import { m } from "framer-motion";
import { ChatMotion } from "@/components/chat/chat-motion";
import {
  lazy,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ExamHeader } from "@/components/exam/exam-header";
import { FacitEdge } from "@/components/exam/facit-edge";
import { ResizeHandle } from "@/components/exam/resize-handle";
import { RouterLinkButton } from "@/components/shared/router-link";
import { useLatest } from "@/hooks/use-latest";
import { cn } from "@/lib/utils";
import { examChatStore, useChatStore } from "@/stores/chat";
import { useExamViewStore } from "@/stores/exam-view";
import { useSettingsStore } from "@/stores/settings";
import type { Exam } from "@/types/exam";

const PdfRenderer = lazy(() =>
  import("@/components/pdf/pdf-renderer").then((m) => ({
    default: m.PdfRenderer,
  })),
);
const loadChatWindow = () => import("@/components/chat/chat-window");
// Memoized so facit hover / overlay toggles in this view don't re-render the
// whole (parked) chat transcript.
const ChatWindow = lazy(() =>
  loadChatWindow().then((mod) => ({ default: memo(mod.default) })),
);
const closeChat = () => examChatStore.getState().close();

const SPLIT_MIN = 20;
const SPLIT_MAX = 80;
const SPLIT_KEY_STEP = 2;
const OVERLAY_MIN = 420;
const OVERLAY_MAX_SHARE = 0.85;

function clampPanelWidth(width: number) {
  return Math.round(
    Math.min(
      window.innerWidth * OVERLAY_MAX_SHARE,
      Math.max(OVERLAY_MIN, width),
    ),
  );
}

const clampSplit = (percent: number) =>
  Math.min(Math.max(percent, SPLIT_MIN), SPLIT_MAX);

function PaneSpinner() {
  return (
    <div className="flex h-full items-center justify-center">
      <CircleNotchIcon className="size-5 animate-spin text-muted-foreground" />
    </div>
  );
}

interface DesktopExamViewProps {
  examId: string;
  courseCode: string;
  examPdfUrl: string;
  examDate: string;
  solutionPdfUrl: string | null;
  exams: Exam[];
}

export function DesktopExamView({
  examId,
  courseCode,
  examPdfUrl,
  examDate,
  solutionPdfUrl,
  exams,
}: DesktopExamViewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const examViewport = useRef<HTMLDivElement>(null);
  const splitRowRef = useRef<HTMLDivElement>(null);
  const split = useRef(55);
  const [facitWidth, setFacitWidth] = useState(() =>
    clampPanelWidth(window.innerWidth * 0.5),
  );
  const [dockedWidth, setDockedWidth] = useState(() =>
    clampPanelWidth(window.innerWidth * 0.4),
  );
  const [overlayChatWidth, setOverlayChatWidth] = useState(() =>
    clampPanelWidth(window.innerWidth * 0.5),
  );
  const [resizing, setResizing] = useState(false);

  const layoutMode = useSettingsStore((s) => s.layoutMode);
  const showExplain = useSettingsStore((s) => s.showExplainPopover);
  const blurFacitUntilHover = useSettingsStore((s) => s.blurFacitUntilHover);
  const isFacitVisible = useExamViewStore((s) => s.isFacitVisible);
  const isHeaderMounted = useExamViewStore((s) => s.isHeaderMounted);
  const chatHasBeenOpened = useExamViewStore((s) => s.chatHasBeenOpened);
  const chatOpen = useChatStore((s) => s.isOpen);

  const isExamOnly = layoutMode === "exam-only";
  const chatWidth = isExamOnly ? dockedWidth : overlayChatWidth;
  const hasFacit = !!solutionPdfUrl;

  const applySplit = useCallback((percent: number) => {
    split.current = clampSplit(percent);
    rootRef.current?.style.setProperty("--exam-split", `${split.current}%`);
  }, []);

  useLayoutEffect(() => {
    applySplit(split.current);
  }, [applySplit]);

  const explainExam = useCallback((text: string, page: number) => {
    examChatStore.getState().stageSelection(`Tenta, sida ${page}\n${text}`);
  }, []);
  const explainSolution = useCallback((text: string, page: number) => {
    examChatStore.getState().stageSelection(`Facit, sida ${page}\n${text}`);
  }, []);

  useEffect(() => {
    useExamViewStore
      .getState()
      .reset(useSettingsStore.getState().blurFacitUntilHover);
    const chat = examChatStore.getState();
    chat.close();
    chat.clearChat();
    return () => {
      const chat = examChatStore.getState();
      chat.close();
      chat.clearChat();
    };
  }, [examId]);

  useEffect(() => {
    useExamViewStore.getState().setSolutionBlurred(blurFacitUntilHover);
  }, [blurFacitUntilHover]);

  useEffect(() => {
    let cancelled = false;
    const warm = () =>
      void loadChatWindow().then(() => {
        if (!cancelled) useExamViewStore.getState().markChatOpened();
      });
    const idle = "requestIdleCallback" in window;
    const handle = idle
      ? window.requestIdleCallback(warm, { timeout: 4000 })
      : window.setTimeout(warm, 1500);
    return () => {
      cancelled = true;
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
    };
  }, [examId]);

  useEffect(() => {
    if (!chatOpen) return;
    const view = useExamViewStore.getState();
    view.setFacitVisible(false, false);
    view.markChatOpened();
  }, [chatOpen]);

  const latest = useLatest({ isExamOnly, hasFacit, facitWidth, resizing });

  useEffect(() => {
    function onMove(e: MouseEvent) {
      const view = useExamViewStore.getState();

      const { isExamOnly, hasFacit, facitWidth, resizing } = latest.current;
      if (
        !isExamOnly ||
        !hasFacit ||
        view.isFacitManual ||
        resizing ||
        examChatStore.getState().isOpen
      ) {
        return;
      }

      const w = window.innerWidth;
      const h = window.innerHeight;
      const safeZone = h * 0.25;
      const inSafeZone = e.clientY < safeZone || e.clientY > h - safeZone;

      if (inSafeZone && !view.isFacitVisible) return;
      if (!view.isFacitVisible && e.clientY < 80) return;
      if (
        view.isFacitVisible &&
        e.clientX >= w - clampPanelWidth(facitWidth) - 40
      )
        return;

      const next = e.clientX > w * 0.92 && !inSafeZone;
      if (next !== view.isFacitVisible) view.setFacitVisible(next);
    }

    function hideAutomaticFacit() {
      const view = useExamViewStore.getState();
      if (!view.isFacitManual && view.isFacitVisible)
        view.setFacitVisible(false);
    }

    function onLeave(e: MouseEvent) {
      // Firefox can emit mouseleave when the pointer hits the display edge.
      // Screen coordinates distinguish that from leaving a smaller window.
      const screen = window.screen as Screen & { availLeft?: number };
      const rightEdge = (screen.availLeft ?? 0) + screen.availWidth;
      const atDisplayEdge = Math.abs(e.screenX - rightEdge) <= 2;
      const atViewportRight = e.clientX >= window.innerWidth - 2;
      const withinViewportHeight =
        e.clientY >= 0 && e.clientY < window.innerHeight;
      if (atDisplayEdge && atViewportRight && withinViewportHeight) return;
      hideAutomaticFacit();
    }

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("blur", hideAutomaticFacit);
    document.documentElement.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("blur", hideAutomaticFacit);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [latest]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const chat = examChatStore.getState();
      const view = useExamViewStore.getState();

      if (e.key === "Escape") {
        if (chat.isOpen && chat.isHistoryOpen) {
          e.preventDefault();
          chat.setHistoryOpen(false);
          return;
        }
        view.setFacitVisible(false, false);
        chat.close();
        return;
      }

      if (chat.isOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const { isExamOnly } = latest.current;
      const key = e.key.toLowerCase();

      if (!isExamOnly && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        e.preventDefault();
        applySplit(
          split.current +
            (e.key === "ArrowRight" ? SPLIT_KEY_STEP : -SPLIT_KEY_STEP),
        );
      } else if (key === "c") {
        e.preventDefault();
        chat.open();
      } else if (key === "e") {
        e.preventDefault();
        if (isExamOnly) {
          const next = !view.isFacitVisible;
          view.setFacitVisible(next, next);
        } else {
          view.setSolutionBlurred(!view.solutionBlurred);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [latest, applySplit]);

  const docked = isExamOnly && chatOpen;
  const dockMargin = docked ? `min(${chatWidth}px, 85vw)` : "0px";
  useLayoutEffect(() => {
    const row = splitRowRef.current;
    const viewport = examViewport.current;
    if (!row || !viewport) return;

    // Move the clipping pane while EmbedPDF keeps its last measured width.
    // A reversed slide reuses the frozen width until the new transition ends.
    if (isExamOnly) {
      viewport.style.width = `${viewport.getBoundingClientRect().width}px`;
    }
    row.style.transition = isExamOnly
      ? "margin-right 200ms cubic-bezier(0.32, 0.72, 0, 1)"
      : "none";
    row.style.marginRight = dockMargin;
    const slide = row
      .getAnimations()
      .find(
        (animation) =>
          animation instanceof CSSTransition &&
          animation.transitionProperty === "margin-right",
      );
    const release = () => {
      viewport.style.width = "";
    };
    if (!slide) {
      release();
      return;
    }
    // A drag cancels the transition and takes over releasing the viewport.
    slide.addEventListener("finish", release);
    return () => slide.removeEventListener("finish", release);
  }, [dockMargin, isExamOnly]);

  const splitRowWidth = useRef({ left: 0, width: 1 });

  return (
    <div
      ref={rootRef}
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-background"
    >
      {isHeaderMounted && (
        <div className="absolute inset-x-0 top-0 z-30">
          <ExamHeader
            exams={exams}
            examId={examId}
            courseCode={courseCode}
            examPdfUrl={examPdfUrl}
            examDate={examDate}
            solutionPdfUrl={solutionPdfUrl}
          />
        </div>
      )}

      <div
        ref={splitRowRef}
        className="relative isolate flex h-full min-h-0 flex-1 flex-row overflow-hidden"
      >
        <div
          className="relative isolate flex h-full min-w-0 justify-center overflow-hidden bg-background"
          style={{ width: isExamOnly ? "100%" : "var(--exam-split)" }}
        >
          <div ref={examViewport} className="relative h-full w-full shrink-0">
            <Suspense fallback={<PaneSpinner />}>
              <PdfRenderer
                pdfUrl={examPdfUrl}
                layoutMode={layoutMode}
                explainEnabled={showExplain}
                onExplain={explainExam}
              />
            </Suspense>
          </div>
          {isExamOnly && hasFacit && !isFacitVisible && !chatOpen && (
            <FacitEdge />
          )}
        </div>

        {!isExamOnly && (
          <>
            <div className="relative z-40 w-0 shrink-0">
              <ResizeHandle
                onResizeStart={() => {
                  const rect = splitRowRef.current?.getBoundingClientRect();
                  splitRowWidth.current = {
                    left: rect?.left ?? 0,
                    width: rect?.width || window.innerWidth,
                  };
                }}
                onResize={(x) => {
                  const { left, width } = splitRowWidth.current;
                  applySplit(((x - left) / width) * 100);
                }}
              />
            </div>
            <div className="relative isolate h-full min-w-0 flex-1 overflow-hidden bg-background">
              {solutionPdfUrl ? (
                <SolutionPane
                  pdfUrl={solutionPdfUrl}
                  explainEnabled={showExplain}
                  onExplain={explainSolution}
                />
              ) : (
                <NoSolution />
              )}
            </div>
          </>
        )}
      </div>

      {isExamOnly && solutionPdfUrl && (
        <SideOverlay
          visible={isFacitVisible && !chatOpen}
          zIndex="z-30"
          width={facitWidth}
          onResize={setFacitWidth}
          onResizeStart={() => setResizing(true)}
          onResizeEnd={() => setResizing(false)}
        >
          <Suspense fallback={<PaneSpinner />}>
            <PdfRenderer
              pdfUrl={solutionPdfUrl}
              layoutMode="exam-only"
              explainEnabled={showExplain}
              onExplain={explainSolution}
            />
          </Suspense>
        </SideOverlay>
      )}

      {chatHasBeenOpened && (
        <SideOverlay
          visible={chatOpen}
          zIndex="z-50"
          shadow={!isExamOnly}
          width={chatWidth}
          onDrag={(width) => {
            if (
              docked &&
              examChatStore.getState().isOpen &&
              splitRowRef.current
            )
              splitRowRef.current.style.marginRight = `${width}px`;
          }}
          onResize={isExamOnly ? setDockedWidth : setOverlayChatWidth}
          onResizeStart={() => {
            // Keep EmbedPDF's measured width fixed while its clipping pane moves.
            const viewport = examViewport.current;
            if (docked && viewport && splitRowRef.current) {
              viewport.style.width = `${viewport.getBoundingClientRect().width}px`;
              splitRowRef.current.style.transition = "none";
            }
            setResizing(true);
          }}
          onResizeEnd={() => {
            if (examViewport.current) examViewport.current.style.width = "";
            setResizing(false);
          }}
        >
          <Suspense fallback={<PaneSpinner />}>
            <ChatWindow
              key={examId}
              examId={examId}
              courseCode={courseCode}
              examUrl={examPdfUrl}
              solutionUrl={solutionPdfUrl}
              onClose={closeChat}
            />
          </Suspense>
        </SideOverlay>
      )}
    </div>
  );
}

function SideOverlay({
  visible,
  zIndex,
  shadow = true,
  onDrag,
  children,
  width,
  onResize,
  onResizeStart,
  onResizeEnd,
}: {
  visible: boolean;
  zIndex: string;
  shadow?: boolean;
  onDrag?: (width: number) => void;
  children: ReactNode;
  width: number;
  onResize: (width: number) => void;
  onResizeStart: () => void;
  onResizeEnd: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const dragWidth = useRef<number | null>(null);
  const [parked, setParked] = useState(!visible);
  if (visible && parked) setParked(false);
  const hidden = !visible && parked;

  return (
    <ChatMotion>
      <m.div
        ref={panel}
        style={{ width, maxWidth: "85vw" }}
        aria-hidden={hidden}
        inert={hidden}
        initial={{ x: "110%" }}
        animate={{ x: visible ? "0%" : "110%" }}
        transition={{ type: "tween", duration: 0.2, ease: [0.32, 0.72, 0, 1] }}
        onAnimationComplete={() => {
          if (!visible) setParked(true);
        }}
        className={cn(
          "fixed inset-y-0 right-0 flex border-l bg-background will-change-transform",
          shadow && "shadow-exam-panel",
          zIndex,
        )}
      >
        <div className="relative z-40 w-0 shrink-0">
          <ResizeHandle
            constrainX={(x) =>
              window.innerWidth - clampPanelWidth(window.innerWidth - x)
            }
            onResize={(x) => {
              const next = window.innerWidth - x;
              if (!panel.current || dragWidth.current === next) return;
              dragWidth.current = next;
              panel.current.style.width = `${next}px`;
              onDrag?.(next);
            }}
            onResizeStart={onResizeStart}
            onResizeEnd={() => {
              if (dragWidth.current !== null) onResize(dragWidth.current);
              dragWidth.current = null;
              onResizeEnd();
            }}
          />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </m.div>
    </ChatMotion>
  );
}

function SolutionPane({
  pdfUrl,
  explainEnabled,
  onExplain,
}: {
  pdfUrl: string;
  explainEnabled: boolean;
  onExplain: (text: string, page: number) => void;
}) {
  const blurred = useExamViewStore((s) => s.solutionBlurred);
  const setBlurred = useExamViewStore((s) => s.setSolutionBlurred);

  return (
    <div
      className="absolute inset-0"
      onMouseEnter={() => setBlurred(false)}
      onMouseLeave={() =>
        setBlurred(useSettingsStore.getState().blurFacitUntilHover)
      }
    >
      <Suspense fallback={<PaneSpinner />}>
        <PdfRenderer
          pdfUrl={pdfUrl}
          layoutMode="exam-with-facit"
          explainEnabled={explainEnabled}
          onExplain={onExplain}
        />
      </Suspense>
      <div
        className={cn(
          "pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-background/30 backdrop-blur-sm transition-[opacity,visibility] duration-150 ease-out motion-reduce:transition-none",
          !blurred && "invisible opacity-0",
        )}
      >
        <p className="text-sm font-medium text-muted-foreground">
          Håll muspekaren för att visa facit
        </p>
        <CursorIcon className="size-6 text-muted-foreground" />
      </div>
    </div>
  );
}

function NoSolution() {
  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="group relative w-full max-w-sm">
        <div className="rounded-md border-2 border-dashed px-8 py-10 transition-colors group-hover:border-primary/30">
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex size-12 items-center justify-center rounded-md bg-muted transition-colors group-hover:bg-primary/10">
              <UploadSimpleIcon className="size-6 text-muted-foreground transition-colors group-hover:text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground/80">
                Inget facit tillgängligt
              </p>
              <p className="mt-1 max-w-55 text-xs leading-relaxed text-muted-foreground">
                Hjälp andra studenter genom att ladda upp facit till denna
                tenta.
              </p>
            </div>
            <RouterLinkButton variant="outline" to="/upload-exams" size="sm">
              <UploadSimpleIcon />
              Ladda upp
            </RouterLinkButton>
          </div>
        </div>
      </div>
    </div>
  );
}
