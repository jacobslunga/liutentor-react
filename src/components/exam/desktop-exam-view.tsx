import { CircleNotchIcon } from "@/components/icons";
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
import {
  slideExamPanel,
  previewPdfResize,
} from "@/components/pdf/pdf-panel-transition";
import { ExamHeader } from "@/components/exam/exam-header";
import { ResizeHandle } from "@/components/exam/resize-handle";
import { cn } from "@/lib/utils";
import { examChatStore, useChatStore } from "@/stores/chat";
import { useSettingsStore } from "@/stores/settings";
import type { Exam } from "@/types/exam";

const PdfRenderer = lazy(() =>
  import("@/components/pdf/pdf-renderer").then((m) => ({
    default: m.PdfRenderer,
  })),
);
const loadChatWindow = () => import("@/components/chat/chat-window");
const ChatWindow = lazy(() =>
  loadChatWindow().then((mod) => ({ default: memo(mod.default) })),
);
const closeChat = () => examChatStore.getState().close();

const OVERLAY_MIN = 420;
const MIN_EXAM_WIDTH = 380;
const MAX_PANEL_WIDTH = `calc(100vw - ${MIN_EXAM_WIDTH}px)`;

function clampPanelWidth(width: number) {
  return Math.round(
    Math.min(window.innerWidth - MIN_EXAM_WIDTH, Math.max(OVERLAY_MIN, width)),
  );
}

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
  const splitRowRef = useRef<HTMLDivElement>(null);
  const [facitWidth, setFacitWidth] = useState(() =>
    clampPanelWidth(window.innerWidth * 0.5),
  );
  const [dockedWidth, setDockedWidth] = useState(() =>
    clampPanelWidth(window.innerWidth * 0.45),
  );
  const [facitVisible, setFacitVisible] = useState(false);
  const [chatHasBeenOpened, setChatHasBeenOpened] = useState(false);
  const showExplain = useSettingsStore((s) => s.showExplainPopover);
  const chatOpen = useChatStore((s) => s.isOpen);
  const explainExam = useCallback((text: string, page: number) => {
    examChatStore.getState().stageSelection(`Tenta, sida ${page}\n${text}`);
  }, []);
  const explainSolution = useCallback((text: string, page: number) => {
    examChatStore.getState().stageSelection(`Facit, sida ${page}\n${text}`);
  }, []);

  useEffect(() => {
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
    let cancelled = false;
    const warm = () =>
      void loadChatWindow().then(() => {
        if (!cancelled) setChatHasBeenOpened(true);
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
    return examChatStore.subscribe((next, prev) => {
      if (next.isOpen && !prev.isOpen) {
        setFacitVisible(false);
        setChatHasBeenOpened(true);
      }
    });
  }, []);
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return;
      const chat = examChatStore.getState();

      if (e.key === "Escape") {
        if (chat.isOpen && chat.isHistoryOpen) {
          e.preventDefault();
          chat.setHistoryOpen(false);
          return;
        }
        setFacitVisible(false);
        chat.close();
        return;
      }

      const target = e.target as HTMLElement | null;
      if (
        target?.isContentEditable ||
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.repeat || document.querySelector('[role="dialog"], [role="menu"]'))
        return;
      const key = e.key.toLowerCase();
      if (key === "c") chat.toggle();
      if (key === "e" && solutionPdfUrl) {
        chat.close();
        setFacitVisible((v) => !v);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [solutionPdfUrl]);
  const facitOpen = !!solutionPdfUrl && facitVisible && !chatOpen;
  const dockWidth = chatOpen ? dockedWidth : facitOpen ? facitWidth : 0;
  const dockMargin = dockWidth
    ? `min(${dockWidth}px, ${MAX_PANEL_WIDTH})`
    : "0px";
  const examViewport = useRef<HTMLDivElement>(null);
  const stopSlide = useRef<(() => void) | undefined>(undefined);
  const finishDrag = useRef<(() => void)[]>([]);
  useLayoutEffect(() => () => stopSlide.current?.(), []);
  useLayoutEffect(() => {
    const row = splitRowRef.current;
    const pane = examViewport.current?.querySelector<HTMLElement>(".pdf-pane");
    if (!row) return;
    // The drag already moved the row. Let its pending zoom commit finish.
    if (!pane || row.style.marginRight === `${dockWidth}px`) {
      row.style.marginRight = dockMargin;
      return;
    }
    stopSlide.current = slideExamPanel(
      row,
      pane,
      dockMargin,
      stopSlide.current,
    );
  }, [dockMargin, dockWidth]);
  function panelResize() {
    return {
      onDrag(width: number) {
        if (splitRowRef.current)
          splitRowRef.current.style.marginRight = `${width}px`;
      },
      onResizeStart() {
        stopSlide.current?.();
        const row = splitRowRef.current;
        if (!row) return;
        row.style.transition = "none";
        for (const pane of row.querySelectorAll<HTMLElement>(".pdf-pane")) {
          if (pane.closest("[inert]")) continue;
          const finish = previewPdfResize(pane);
          if (finish) finishDrag.current.push(finish);
        }
      },
      onResizeEnd() {
        for (const finish of finishDrag.current.splice(0)) finish();
      },
    };
  }

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-background">
      <ExamHeader
        exams={exams}
        examId={examId}
        courseCode={courseCode}
        examPdfUrl={examPdfUrl}
        examDate={examDate}
        solutionPdfUrl={solutionPdfUrl}
        facitOpen={facitOpen}
        onToggleFacit={() => {
          closeChat();
          setFacitVisible(!facitOpen);
        }}
      />
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <div ref={splitRowRef} className="relative h-full">
          <div ref={examViewport} className="h-full overflow-hidden">
            <Suspense fallback={<PaneSpinner />}>
              <PdfRenderer
                pdfUrl={examPdfUrl}
                examFileName={`${courseCode}_${examDate}_EXAM.pdf`}
                explainEnabled={showExplain}
                onExplain={explainExam}
              />
            </Suspense>
          </div>
          {/* Both panels follow the same animated edge as the exam. */}
          {solutionPdfUrl && (
            <SideOverlay
              visible={facitOpen}
              closing={!chatOpen}
              width={facitWidth}
              onResize={setFacitWidth}
              {...panelResize()}
            >
              <Suspense fallback={<PaneSpinner />}>
                <PdfRenderer
                  pdfUrl={solutionPdfUrl}
                  sidebarSide="right"
                  examFileName={`${courseCode}_${examDate}_SOLUTION.pdf`}
                  explainEnabled={showExplain}
                  onExplain={explainSolution}
                />
              </Suspense>
            </SideOverlay>
          )}

          {chatHasBeenOpened && (
            <SideOverlay
              visible={chatOpen}
              closing={!facitOpen}
              width={dockedWidth}
              onResize={setDockedWidth}
              {...panelResize()}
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
      </div>
    </div>
  );
}

function SideOverlay({
  visible,
  closing,
  onDrag,
  children,
  width,
  onResize,
  onResizeStart,
  onResizeEnd,
}: {
  visible: boolean;
  closing: boolean;
  onDrag?: (width: number) => void;
  children: ReactNode;
  width: number;
  onResize: (width: number) => void;
  onResizeStart: () => void;
  onResizeEnd: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const dragWidth = useRef<number | null>(null);

  return (
    <ChatMotion>
      <div
        ref={panel}
        style={{ width, maxWidth: MAX_PANEL_WIDTH }}
        aria-hidden={!visible}
        inert={!visible}
        className={cn(
          "absolute inset-y-0 left-full z-30 flex bg-background",
          !visible && "invisible",
          !visible &&
            closing &&
            "motion-safe:transition-[visibility] motion-safe:delay-[160ms] motion-safe:duration-0",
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
              onResizeEnd();
              if (dragWidth.current !== null) onResize(dragWidth.current);
              dragWidth.current = null;
            }}
          />
        </div>
        <div className="min-w-0 flex-1 overflow-hidden">{children}</div>
      </div>
    </ChatMotion>
  );
}
