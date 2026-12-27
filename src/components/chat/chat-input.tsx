import {
  ArrowUpIcon,
  BookOpenIcon,
  CaretDownIcon,
  ChatTextIcon,
  FileTextIcon,
  ImageIcon,
  PaperclipIcon,
  PlusIcon,
  XIcon,
} from "@/components/icons";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type Ref,
} from "react";
import { useQuery } from "@tanstack/react-query";
import { m, useReducedMotion } from "framer-motion";
import { toast } from "sonner";
import {
  acceptFiles,
  FILE_INPUT_ACCEPT,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENTS_TOTAL_SIZE,
} from "@/lib/chat-attachments";
import {
  CHAT_EFFORTS,
  type ChatEffort,
  type ChatModelId,
} from "@/lib/chat-models";
import {
  activeMentionQuery,
  findMentionRanges,
  splitCourseMentions,
} from "@/lib/course-mentions";
import { formatFileSize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { MAX_CHAT_MESSAGE_LENGTH } from "@/lib/chat-limits";
import { formattedClipboardText } from "@/lib/chat-paste";
import { coursesQuery } from "@/queries/exams";
import {
  useChatStore,
  useChatStoreApi,
  type ChatAttachment,
} from "@/stores/chat";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  MOBILE_QUERY,
  useSelectedModel,
  useSettingsStore,
} from "@/stores/settings";
import {
  CourseMentionMenu,
  type CourseMentionMenuApi,
} from "./course-mention-menu";
import { SelectionQuote } from "./selection-quote";
import { IconButton } from "@/components/shared/icon-button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const MAX_LENGTH = MAX_CHAT_MESSAGE_LENGTH;

const MENTION_PILL_CLASS =
  "rounded-[5px] bg-primary/15 text-transparent ring-2 ring-primary/15 box-decoration-clone";

const COUNTER_FROM = MAX_LENGTH * 0.8;

export interface ChatInputApi {
  focus: () => void;
  getText: () => string;
  setText: (value: string) => void;
  getAttachments: () => ChatAttachment[];
  setAttachments: (value: ChatAttachment[]) => void;
  clearAttachments: () => void;
  discardAttachments: () => void;
  addFiles: (files: File[]) => void;
}

interface ChatInputProps {
  ref?: Ref<ChatInputApi>;
  initialText?: string;
  initialAttachments?: ChatAttachment[];
  selectionContext?: string;
  className?: string;
  placeholder?: string;
  welcome?: boolean;
  contained?: boolean;
  showDisclaimer?: boolean;

  courseMentions?: boolean;

  courseExamAnalysis?: {
    enabled: boolean;
    onChange: (enabled: boolean) => void;
  };
  onSend: () => void;
  onCancel: () => void;
  onClearSelectionContext: () => void;
}

export function ChatInput({
  ref,
  initialText = "",
  initialAttachments = [],
  selectionContext,
  className,
  placeholder = "Fråga vad som helst",
  welcome = false,
  contained = false,
  showDisclaimer = false,
  courseMentions = false,
  courseExamAnalysis,
  onSend,
  onCancel,
  onClearSelectionContext,
}: ChatInputProps) {
  const chatStore = useChatStoreApi();
  const mobile = useMediaQuery(MOBILE_QUERY);
  const isLoading = useChatStore((s) => s.isLoading);
  const composerRef = useRef<HTMLDivElement>(null);
  const promptGridRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const measurementRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [attachments, setAttachments] = useState<ChatAttachment[]>(() =>
    initialAttachments.filter((a) => a.active && a.file),
  );
  const [hasText, setHasText] = useState(!!initialText.trim());
  const [hasInput, setHasInput] = useState(initialText.length > 0);
  const [longLength, setLongLength] = useState(0);
  const [{ textHeight, multiline }, setPromptSize] = useState({
    textHeight: 24,
    multiline: false,
  });
  const [composerSize, setComposerSize] = useState<{
    height: number;
    layoutKey: string;
    animate: boolean;
  }>();
  const reducedMotion = useReducedMotion();
  const [resizeReady, setResizeReady] = useState(false);
  const [mention, setMention] = useState<{
    start: number;
    query: string;
  } | null>(null);
  const mentionMenuRef = useRef<CourseMentionMenuApi>(null);
  const attachmentsRef = useRef(attachments);
  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);

  const mentionLayerRef = useRef<HTMLDivElement>(null);
  const hasHeader =
    !!selectionContext ||
    attachments.length > 0 ||
    !!courseExamAnalysis?.enabled;
  const layoutKey = `${hasHeader}-${attachments.length}-${!!courseExamAnalysis?.enabled}`;
  const resizeTransition =
    reducedMotion || !resizeReady || !composerSize?.animate
      ? { duration: 0 }
      : { duration: 0.22, ease: [0.22, 1, 0.36, 1] as const };

  // Apply the initial measurements immediately; only animate later resizes.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setResizeReady(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  const renderMentionPills = (value: string) => {
    const layer = mentionLayerRef.current;
    if (!layer) return;
    const nodes = splitCourseMentions(value).map((part) => {
      if (part.type === "text") return document.createTextNode(part.text);
      const pill = document.createElement("span");
      pill.className = MENTION_PILL_CLASS;
      pill.textContent = part.text;
      return pill;
    });

    layer.replaceChildren(...nodes, document.createTextNode("\u200b"));
    layer.scrollTop = textareaRef.current?.scrollTop ?? 0;
  };

  const syncTextState = (value: string) => {
    setHasText(!!value.trim());
    setHasInput(value.length > 0);
    setLongLength(value.length >= COUNTER_FROM ? value.length : 0);
    renderMentionPills(value);
  };

  const measurePrompt = useCallback(() => {
    const textarea = textareaRef.current;
    const measurement = measurementRef.current;
    const grid = promptGridRef.current;
    if (!textarea || !measurement || !grid) return;

    const style = getComputedStyle(textarea);
    const gridStyle = getComputedStyle(grid);
    const padding =
      parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const lineHeight = parseFloat(style.lineHeight);
    // Measure against the middle track even when expanded, so widening the
    // prompt doesn't make it immediately collapse when a draft first wraps.
    const [, middleTrack] = gridStyle.gridTemplateColumns.split(/\s+/);
    const compactWidth = parseFloat(middleTrack);
    if (!compactWidth) return;
    const fullWidth =
      grid.clientWidth -
      parseFloat(gridStyle.paddingLeft) -
      parseFloat(gridStyle.paddingRight);
    measurement.value = textarea.value.endsWith("\n")
      ? `${textarea.value}\u200b`
      : textarea.value;
    const measureAtWidth = (width: number) => {
      measurement.style.width = `${Math.max(1, width - padding)}px`;
      return measurement.scrollHeight;
    };
    const compactHeight = measureAtWidth(compactWidth);
    const multiline = compactHeight > lineHeight + 1;
    const textHeight = Math.min(
      192,
      Math.max(
        lineHeight,
        multiline ? measureAtWidth(fullWidth) : compactHeight,
      ),
    );
    setPromptSize((previous) =>
      previous.textHeight === textHeight && previous.multiline === multiline
        ? previous
        : { textHeight, multiline },
    );
  }, []);

  const setText = (value: string) => {
    if (textareaRef.current) textareaRef.current.value = value;
    syncTextState(value);
    setMention(null);
    measurePrompt();
  };

  function syncMention(textarea: HTMLTextAreaElement) {
    if (!courseMentions) return;
    const next =
      textarea.selectionStart === textarea.selectionEnd
        ? activeMentionQuery(textarea.value, textarea.selectionStart)
        : null;
    setMention((current) =>
      current?.start === next?.start && current?.query === next?.query
        ? current
        : next,
    );
  }

  function replaceRange(start: number, end: number, text: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const before = textarea.value;
    const expected = before.slice(0, start) + text + before.slice(end);
    textarea.focus();
    textarea.setSelectionRange(start, end);
    const done = document.execCommand(
      text ? "insertText" : "delete",
      false,
      text,
    );

    if (!done || textarea.value !== expected) {
      textarea.value = expected;
      const caret = start + text.length;
      textarea.setSelectionRange(caret, caret);
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function pickMention(code: string) {
    const textarea = textareaRef.current;
    if (!textarea || !mention) return;

    const rest = /^\S*\s?/.exec(textarea.value.slice(textarea.selectionStart));
    const end = textarea.selectionStart + (rest?.[0].length ?? 0);
    replaceRange(mention.start, end, `@${code} `);
  }

  const { data: courses } = useQuery({
    ...coursesQuery,
    enabled: courseMentions,
  });
  const courseCodes = useMemo(
    () => new Set(courses?.map((c) => c.code)),
    [courses],
  );

  function deleteMention(key: string): boolean {
    const textarea = textareaRef.current;
    if (!courseMentions || !textarea) return false;
    const caret = textarea.selectionStart;
    if (caret !== textarea.selectionEnd) return false;
    const range = findMentionRanges(textarea.value).find(
      ({ start, end, code }) =>
        courseCodes.has(code) &&
        (key === "Backspace"
          ? caret > start && caret <= end
          : caret >= start && caret < end),
    );
    if (!range) return false;
    replaceRange(range.start, range.end, "");
    return true;
  }

  useLayoutEffect(() => {
    measurePrompt();
    let frame = 0;
    // Height changes during the reveal do not affect text wrapping.
    const widths = new WeakMap<Element, number>();
    const observer = new ResizeObserver((entries) => {
      let widthChanged = false;
      for (const entry of entries) {
        const width = entry.contentRect.width;
        if (widths.get(entry.target) !== width) {
          widths.set(entry.target, width);
          widthChanged = true;
        }
      }
      if (!widthChanged) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measurePrompt);
    });
    if (promptGridRef.current) observer.observe(promptGridRef.current);
    document.fonts.addEventListener("loadingdone", measurePrompt);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measurePrompt);
      cancelAnimationFrame(frame);
    };
  }, [measurePrompt]);

  useLayoutEffect(() => {
    const composer = composerRef.current;
    if (!composer) return;

    // Measure the natural content independently of the animated shell.
    // Include the shell's one-pixel border on both sides.
    const measure = () => {
      const height = composer.offsetHeight + 2;
      setComposerSize((previous) => {
        if (previous?.height === height && previous.layoutKey === layoutKey)
          return previous;
        return {
          height,
          layoutKey,
          // Growing text must be visible at once; animate everything else.
          animate:
            !previous ||
            previous.layoutKey !== layoutKey ||
            height < previous.height,
        };
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(composer);
    return () => observer.disconnect();
  }, [layoutKey, textHeight, multiline]);

  const addFiles = (files: File[]) => {
    if (chatStore.getState().isLoading) return;
    const existing = [
      ...chatStore.getState().getActiveAttachments(),
      ...attachmentsRef.current,
    ];
    const { accepted, errors } = acceptFiles(files, existing);
    if (accepted.length) setAttachments((current) => [...current, ...accepted]);
    for (const error of errors) toast.error(error);
  };

  useImperativeHandle(ref, () => ({
    focus: () => textareaRef.current?.focus({ preventScroll: true }),
    getText: () => textareaRef.current?.value ?? "",
    setText,
    getAttachments: () => [...attachmentsRef.current],
    setAttachments: (value) =>
      setAttachments(value.filter((a) => a.active && a.file)),
    clearAttachments: () => setAttachments([]),
    discardAttachments: () => {
      for (const a of attachmentsRef.current)
        if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
      setAttachments([]);
    },
    addFiles,
  }));

  useEffect(() => {
    textareaRef.current?.focus({ preventScroll: true });
    renderMentionPills(textareaRef.current?.value ?? "");
  }, []);

  const tooLong = longLength > MAX_LENGTH;
  const canSend = (hasText || attachments.length > 0) && !tooLong;

  const activeCount = useChatStore((s) => s.getActiveAttachments().length);
  const activeBytes = useChatStore((s) =>
    s.getActiveAttachments().reduce((sum, a) => sum + a.size, 0),
  );
  const capacityReached =
    activeCount + attachments.length >= MAX_ATTACHMENTS ||
    activeBytes + attachments.reduce((sum, a) => sum + a.size, 0) >=
      MAX_ATTACHMENTS_TOTAL_SIZE;

  function submit() {
    if (canSend && !isLoading) onSend();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (mention && mentionMenuRef.current?.handleKey(e.key)) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    if (
      (e.key === "Backspace" || e.key === "Delete") &&
      !e.altKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      deleteMention(e.key)
    ) {
      e.preventDefault();
      return;
    }

    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      e.preventDefault();
      e.stopPropagation();
      submit();
    }
  }

  function removeAttachment(id: string) {
    setAttachments((current) => {
      const removed = current.find((a) => a.id === id);
      if (removed?.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      return current.filter((a) => a.id !== id);
    });
  }

  const sendButton = (
    <IconButton
      type="button"
      variant="default"
      className={cn(
        "col-start-3 rounded-lg",
        multiline ? "row-start-2" : "row-start-1",
      )}
      aria-label={isLoading ? "Avbryt svar" : "Skicka meddelande"}
      hideTooltip
      disabled={!isLoading && !canSend}
      onClick={() => (isLoading ? onCancel() : submit())}
    >
      {isLoading ? <StopIcon /> : <ArrowUpIcon />}
    </IconButton>
  );

  return (
    <form
      className={cn(
        "pointer-events-auto w-full",
        contained ? "px-3" : "px-3 sm:px-4",
        className,
      )}
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div
        className={cn(
          "relative mx-auto",
          !contained && "chat-column",
          !contained && (welcome ? "chat-welcome-column" : "px-4 sm:px-5"),
        )}
      >
        <m.div
          initial={false}
          animate={{
            height: composerSize?.height ?? "auto",
          }}
          transition={resizeTransition}
          className="relative overflow-hidden rounded-xl border border-(--chat-composer-border) bg-(--chat-composer)"
        >
          {/* Keep the controls anchored while the shell reveals its new height. */}
          <div ref={composerRef} className="absolute inset-x-0 bottom-0">
            {hasHeader && (
              <m.div className="overflow-hidden">
                <div className="flex flex-col items-stretch gap-2 px-3 pt-3 pb-2">
                  {courseExamAnalysis?.enabled && (
                    <div className="flex items-center gap-2">
                      <div className="flex min-w-0 items-center gap-2 rounded-md bg-primary/10 py-1 pr-1 pl-2.5 text-xs text-primary">
                        <BookOpenIcon className="size-3.5 shrink-0" />
                        <span className="min-w-0 truncate">
                          Kursens tentor · nästa meddelande
                        </span>
                        <IconButton
                          type="button"
                          size="icon-xs"
                          className="rounded-full"
                          aria-label="Ta bort kursanalys"
                          disabled={isLoading}
                          onClick={() => courseExamAnalysis.onChange(false)}
                        >
                          <XIcon />
                        </IconButton>
                      </div>
                    </div>
                  )}
                  {selectionContext && (
                    <div className="relative w-40 max-w-full overflow-hidden rounded-2xl border border-border bg-background">
                      <div className="px-3 pt-3 pr-7 pb-4 text-sm leading-relaxed text-muted-foreground">
                        <div className="line-clamp-4 wrap-break-word">
                          <SelectionQuote text={selectionContext} />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 border-t border-border bg-muted/40 px-3 py-2 text-xs text-foreground">
                        <ChatTextIcon className="size-3.5 shrink-0" />
                        Markerad text
                      </div>
                      <IconButton
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="absolute top-1 right-1 rounded-full"
                        aria-label="Ta bort citatet"
                        onClick={onClearSelectionContext}
                      >
                        <XIcon />
                      </IconButton>
                    </div>
                  )}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {attachments.map((a) => (
                        <div
                          key={a.id}
                          className="flex max-w-full min-w-0 items-center gap-2 rounded-md bg-background px-2.5 py-1.5 text-xs font-normal text-foreground"
                        >
                          {a.mediaType === "application/pdf" ? (
                            <FileTextIcon className="size-3.5 shrink-0 text-muted-foreground" />
                          ) : a.previewUrl ? (
                            <img
                              src={a.previewUrl}
                              alt=""
                              className="size-10 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <ImageIcon className="size-3.5 shrink-0 text-muted-foreground" />
                          )}
                          <span className="max-w-20 truncate" title={a.name}>
                            {a.name}
                          </span>
                          <span className="shrink-0 text-muted-foreground">
                            {formatFileSize(a.size)}
                          </span>
                          <IconButton
                            variant="ghost"
                            size="icon-sm"
                            className="rounded-full"
                            aria-label={`Ta bort ${a.name}`}
                            onClick={() => removeAttachment(a.id)}
                          >
                            <XIcon />
                          </IconButton>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </m.div>
            )}

            <div
              ref={promptGridRef}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-end gap-1 px-2 py-1.5"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                accept={FILE_INPUT_ACCEPT}
                onChange={(e) => {
                  if (e.target.files) addFiles(Array.from(e.target.files));
                  e.target.value = "";
                }}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    type="button"
                    variant="ghost"
                    className={cn(
                      "col-start-1",
                      multiline ? "row-start-2" : "row-start-1",
                    )}
                    aria-label="Lägg till i meddelandet"
                    hideTooltip
                    disabled={isLoading}
                  >
                    <PlusIcon className="size-5" />
                  </IconButton>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side="top"
                  align="start"
                  sideOffset={12}
                  collisionPadding={12}
                  className="w-72 max-w-[calc(100vw-1.5rem)] p-1.5"
                >
                  <DropdownMenuItem
                    className="gap-2.5 px-2.5 py-2.5"
                    disabled={capacityReached}
                    onSelect={() => fileInputRef.current?.click()}
                  >
                    <PaperclipIcon />
                    Bifoga filer
                  </DropdownMenuItem>
                  {courseExamAnalysis && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuCheckboxItem
                        checked={courseExamAnalysis.enabled}
                        onCheckedChange={(checked) =>
                          courseExamAnalysis.onChange(checked === true)
                        }
                        className="items-start gap-2.5 py-2.5 pl-2.5"
                      >
                        <BookOpenIcon className="mt-0.5" />
                        <span className="flex min-w-0 flex-col gap-0.5">
                          <span>Analysera kursens tentor</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            För nästa meddelande
                          </span>
                        </span>
                      </DropdownMenuCheckboxItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>

              <div
                className={cn(
                  "relative row-start-1 min-w-0",
                  multiline ? "col-span-full" : "col-start-2",
                )}
              >
                {!hasInput && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1 right-2 left-2 truncate text-base leading-6 text-muted-foreground"
                  >
                    {placeholder}
                  </span>
                )}
                {courseMentions && (
                  <div
                    ref={mentionLayerRef}
                    aria-hidden
                    className="pointer-events-none absolute inset-0 overflow-hidden px-2 py-1 text-base leading-6 wrap-break-word whitespace-pre-wrap text-transparent"
                  />
                )}
                <textarea
                  ref={textareaRef}
                  defaultValue={initialText}
                  rows={1}
                  aria-label="Meddelande"
                  className="relative block max-h-52 w-full resize-none border-0 bg-transparent px-2 py-1 text-base leading-6 text-foreground outline-none"
                  style={{
                    height: textHeight + 8,
                    overflowY: textHeight >= 192 ? "auto" : "hidden",
                  }}
                  onInput={(e) => {
                    syncTextState(e.currentTarget.value);
                    syncMention(e.currentTarget);
                    measurePrompt();
                  }}
                  onPaste={(event) => {
                    if (
                      event.defaultPrevented ||
                      event.clipboardData.files.length
                    )
                      return;
                    const text = formattedClipboardText(
                      event.clipboardData.getData("text/html"),
                    );
                    if (!text) return;
                    event.preventDefault();
                    const textarea = event.currentTarget;
                    replaceRange(
                      textarea.selectionStart,
                      textarea.selectionEnd,
                      text,
                    );
                    syncTextState(textarea.value);
                    syncMention(textarea);
                    measurePrompt();
                  }}
                  onSelect={(e) => syncMention(e.currentTarget)}
                  onBlur={() => setMention(null)}
                  onScroll={(e) => {
                    if (mentionLayerRef.current)
                      mentionLayerRef.current.scrollTop =
                        e.currentTarget.scrollTop;
                  }}
                  onKeyDown={onKeyDown}
                />
              </div>
              {sendButton}
            </div>
          </div>
        </m.div>

        {(showDisclaimer || longLength > 0 || !mobile) && (
          <div className="mt-1 flex min-h-6 flex-wrap items-center gap-x-2 px-1 text-xs text-muted-foreground">
            {showDisclaimer && <p>AI kan göra misstag. Kontrollera svar.</p>}
            <div className="ml-auto flex items-center gap-2">
              {longLength > 0 && (
                <span
                  className={cn(
                    "tabular-nums",
                    tooLong && "font-medium text-destructive",
                  )}
                >
                  {longLength.toLocaleString("sv-SE")} /{" "}
                  {MAX_LENGTH.toLocaleString("sv-SE")}
                </span>
              )}
              {!mobile && <ModelPicker />}
            </div>
          </div>
        )}

        {mention && (
          <CourseMentionMenu
            ref={mentionMenuRef}
            className={welcome ? undefined : "inset-x-4 sm:inset-x-5"}
            query={mention.query}
            onPick={pickMention}
            onClose={() => setMention(null)}
          />
        )}

        <textarea
          ref={measurementRef}
          aria-hidden="true"
          tabIndex={-1}
          rows={1}
          className="pointer-events-none invisible absolute h-0 overflow-hidden border-0 p-0 text-base leading-6 wrap-break-word whitespace-pre-wrap"
        />
      </div>
    </form>
  );
}

function StopIcon() {
  return <span className="size-2.5 rounded-xs bg-current" aria-hidden />;
}

function ModelPicker() {
  const { selectedModelId, selectedEffort, availableModels, availableEfforts } =
    useSelectedModel();
  const setSelectedModelId = useSettingsStore((s) => s.setSelectedModelId);
  const setSelectedEffort = useSettingsStore((s) => s.setSelectedEffort);
  const modelLabel = (
    availableModels.find((model) => model.id === selectedModelId) ??
    availableModels[0]
  ).label;
  const effortLabel =
    CHAT_EFFORTS.find((effort) => effort.id === selectedEffort)?.label ?? "";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-label={`Modell: ${modelLabel}, tankenivå: ${effortLabel}`}
        >
          {modelLabel} {effortLabel}
          <CaretDownIcon className="transition-transform group-aria-expanded/button:rotate-180 motion-reduce:transition-none" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" className="w-56">
        <DropdownMenuRadioGroup
          aria-label="Modell"
          value={selectedModelId}
          onValueChange={(value) => setSelectedModelId(value as ChatModelId)}
        >
          {availableModels.map((model) => (
            <DropdownMenuRadioItem key={model.id} value={model.id}>
              {model.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            className="[&>svg]:ml-0"
            aria-label={`Tankenivå: ${effortLabel}`}
          >
            Tankenivå{" "}
            <span className="ml-auto text-sm text-muted-foreground">
              {effortLabel}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent
              className="min-w-36"
              sideOffset={6}
              collisionPadding={12}
            >
              <DropdownMenuLabel>Tankenivå</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                aria-label="Tankenivå"
                value={selectedEffort}
                onValueChange={(value) =>
                  setSelectedEffort(value as ChatEffort)
                }
              >
                {availableEfforts.map((effort) => (
                  <DropdownMenuRadioItem key={effort.id} value={effort.id}>
                    {effort.label}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
