"use client";

import {
  ArrowUp,
  AudioLines,
  Camera,
  Delete,
  Folder,
  Globe,
  Maximize2,
  Mic,
  Minimize2,
  Paperclip,
  Plug,
  Plus,
  Puzzle,
  Square,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import {
  AnimatePresence,
  type HTMLMotionProps,
  motion,
  type Transition,
} from "motion/react";
import Image from "next/image";
import type {
  ClipboardEventHandler,
  CompositionEventHandler,
  Dispatch,
  InputEventHandler,
  KeyboardEventHandler,
  Ref,
  RefObject,
  SetStateAction,
} from "react";
import {
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Button, Menu, Tooltip } from "@/components/parts";
import { cn } from "@/lib/cn";
import { THEME, TRANSITION } from "@/lib/motion";
import { useNativeScroll } from "@/lib/scroll";
import { SHORTCUTS, useKeyboardShortcuts } from "@/lib/shortcuts";

const ASK_PAGE_SHORTCUT_SCOPE = { kind: "page", page: "ask" } as const;
const ASK_COMPOSER_SHORTCUT_SCOPE = {
  kind: "area",
  page: "ask",
  area: "composer",
} as const;

export interface TextareaInputMetrics {
  isAdjusted: boolean;
  isScrollable: boolean;
  singleLineHeight: number;
}

export interface TextareaInputHandle {
  insertText: (text: string) => void;
  captureCaretPosition: (fallbackScrollTop?: number) => {
    caretTop: number;
    caretRatio: number | null;
  };
}

export interface TextareaInputProps
  extends Omit<
    HTMLMotionProps<"div">,
    | "aria-multiline"
    | "onCompositionEnd"
    | "onCompositionStart"
    | "onInput"
    | "onKeyDown"
    | "onPaste"
    | "placeholder"
  > {
  apiRef?: Ref<TextareaInputHandle>;
  autoResize?: boolean;
  canSubmit?: boolean;
  expanded?: boolean;
  isMobile?: boolean;
  maxLines?: number;
  onCompositionEnd?: CompositionEventHandler<HTMLDivElement>;
  onCompositionStart?: CompositionEventHandler<HTMLDivElement>;
  onInput?: InputEventHandler<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>;
  onMetricsChange?: (metrics: TextareaInputMetrics) => void;
  onPaste?: ClipboardEventHandler<HTMLDivElement>;
  onSubmit?: () => void;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  scrollContainerRef?: RefObject<HTMLDivElement | null>;
  submitOnEnter?: boolean;
  value?: string;
  onCollapse?: () => void;
}

export type AttachedFile = {
  id: string;
  file: File;
  source: "input" | "paste" | "drag";
};

export interface TextareaSubmitData {
  text: string;
  files: AttachedFile[];
  isVoiceRecording: boolean;
}

interface ImageCaptureConstructor {
  new (
    track: MediaStreamTrack,
  ): {
    grabFrame(): Promise<ImageBitmap>;
  };
}

type VoiceRecognitionAlternative = { transcript: string };
type VoiceRecognitionResult = {
  isFinal: boolean;
  length: number;
  [index: number]: VoiceRecognitionAlternative;
};
type VoiceRecognitionResultList = {
  length: number;
  [index: number]: VoiceRecognitionResult;
};
type VoiceRecognitionEvent = { results: VoiceRecognitionResultList };
type VoiceRecognitionErrorEvent = { error: string };

type BrowserSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: VoiceRecognitionEvent) => void) | null;
  onerror: ((event: VoiceRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type BrowserSpeechRecognitionConstructor = new () => BrowserSpeechRecognition;
type BrowserSpeechRecognitionWindow = Window & {
  SpeechRecognition?: BrowserSpeechRecognitionConstructor;
  webkitSpeechRecognition?: BrowserSpeechRecognitionConstructor;
};

type VoiceInputSession = {
  stream: MediaStream;
  audioContext: AudioContext;
  source: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  recognition: BrowserSpeechRecognition;
  cancelled: boolean;
  recording: boolean;
  mediaReleased: boolean;
  networkRetries: number;
};

const releaseVoiceMedia = (session: VoiceInputSession) => {
  if (session.mediaReleased) return;
  session.mediaReleased = true;
  session.source.disconnect();
  for (const track of session.stream.getTracks()) track.stop();
  if (session.audioContext.state !== "closed") {
    void session.audioContext.close().catch((error: unknown) => {
      console.warn("Audio context cleanup failed:", error);
    });
  }
};

const PLACEHOLDERS = [
  "Fluinaに訊いてみて！",
  "/ を入力してコマンドを発動！",
  "# を入力してタグを追記！",
  "リンクを挿入！",
  "コピペで註記！",
  "ドラッグ＆ドロップでファイルを添付！",
  "今日も、おつかれ様。",
];

export const FILE_TILE_CLASS =
  "size-30 relative flex-none overflow-clip flex justify-start items-center bg-back-2 border border-back-5 rounded-2xl";

export const FilePreview = ({
  name,
  type,
  url,
}: {
  name: string;
  type: string;
  url: string | null | undefined;
}) => {
  const lastDotIndex = name.lastIndexOf(".");
  const isExtensionOnly = name.startsWith(".") && lastDotIndex === 0;
  const hasExtension = lastDotIndex > 0;
  const baseName = isExtensionOnly
    ? ""
    : hasExtension
      ? name.slice(0, lastDotIndex)
      : name;
  const badge = isExtensionOnly
    ? name.slice(1).toUpperCase()
    : hasExtension
      ? name.slice(lastDotIndex + 1).toUpperCase()
      : "";

  if (url) {
    return (
      <div className="relative size-full">
        {type.startsWith("video/") ? (
          <video
            src={url}
            className="size-full object-cover"
            preload="metadata"
          >
            <track kind="captions" />
          </video>
        ) : (
          <Image
            src={url}
            alt={name}
            fill
            unoptimized
            className="size-full object-cover"
          />
        )}

        {badge && (
          <div className="absolute left-1 right-1 bottom-1">
            <span className="block text-xs text-center truncate w-full p-1 border border-back-5 bg-back-3 rounded-2xl">
              {badge}
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="p-1 size-full flex flex-col justify-between">
      <span className="line-clamp-3 p-1 break-all text-ellipsis text-sm text-left">
        {baseName || name}
      </span>

      {badge && (
        <span className="text-xs text-center truncate w-full p-1 border border-back-5 bg-back-3 rounded-2xl">
          {badge}
        </span>
      )}
    </div>
  );
};

const AttachedFilePreview = memo(({ file }: { file: File }) => {
  const [preview, setPreview] = useState<{
    file: File;
    url: string;
  } | null>(null);

  useEffect(() => {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview({ file, url });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <FilePreview
      name={file.name}
      type={file.type}
      url={preview?.file === file ? preview.url : null}
    />
  );
});

const EDITABLE_BLOCK_TAGS = new Set(["DIV", "P"]);

const isEditableBlock = (node: Node): node is HTMLElement =>
  node instanceof HTMLElement && EDITABLE_BLOCK_TAGS.has(node.tagName);

const getEditableInlineText = (node: Node): string => {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node instanceof HTMLBRElement) return "\n";
  if (isEditableBlock(node)) return getEditableBlockText(node);
  let text = "";
  for (const child of node.childNodes) {
    text += getEditableInlineText(child);
  }
  return text;
};

const getEditableBlockText = (block: HTMLElement): string => {
  if (
    block.childNodes.length === 1 &&
    block.firstChild instanceof HTMLBRElement
  ) {
    return "";
  }

  const parts: string[] = [];
  let inlineText = "";
  for (const child of block.childNodes) {
    if (isEditableBlock(child)) {
      if (inlineText) parts.push(inlineText);
      parts.push(getEditableBlockText(child));
      inlineText = "";
    } else {
      inlineText += getEditableInlineText(child);
    }
  }
  if (inlineText) parts.push(inlineText);
  return parts.join("\n");
};

const getEditableText = (element: HTMLElement) => {
  if (
    element.childNodes.length === 1 &&
    element.firstChild instanceof HTMLBRElement
  ) {
    return "";
  }

  const lines: string[] = [];
  let inlineText = "";
  const flushInlineText = () => {
    if (!inlineText) return;
    let start = 0;
    let newline = inlineText.indexOf("\n", start);
    while (newline !== -1) {
      lines.push(inlineText.slice(start, newline));
      start = newline + 1;
      newline = inlineText.indexOf("\n", start);
    }
    lines.push(inlineText.slice(start));
    inlineText = "";
  };

  for (const child of element.childNodes) {
    if (isEditableBlock(child)) {
      flushInlineText();
      lines.push(getEditableBlockText(child));
    } else {
      inlineText += getEditableInlineText(child);
    }
  }
  flushInlineText();
  return lines.join("\n");
};

export const TextareaInput = forwardRef<HTMLDivElement, TextareaInputProps>(
  (
    {
      apiRef,
      autoResize = false,
      canSubmit = false,
      className,
      contentEditable = true,
      expanded = false,
      isMobile = false,
      maxLines = 5,
      onCollapse,
      onCompositionEnd,
      onCompositionStart,
      onInput,
      onKeyDown,
      onMetricsChange,
      onPaste,
      onSubmit,
      onValueChange,
      placeholder,
      scrollContainerRef,
      spellCheck = false,
      submitOnEnter = false,
      value,
      ...props
    },
    forwardedRef,
  ) => {
    const [uncontrolledValue, setUncontrolledValue] = useState(value ?? "");
    const currentValue = value ?? uncontrolledValue;
    const currentValueRef = useRef(currentValue);
    currentValueRef.current = currentValue;
    const layoutPropsRef = useRef({ contentEditable, expanded });
    const editorRef = useRef<HTMLDivElement>(null);
    const measurementRef = useRef<HTMLDivElement | null>(null);
    const measurementStyleRef = useRef<string | null>(null);
    const singleLineHeightRef = useRef(0);
    const singleLineWidthRef = useRef(0);
    const isAdjustedRef = useRef(false);
    const isComposingRef = useRef(false);
    const pendingLineBreakRef = useRef(false);
    const pendingLineBreakTimeoutRef = useRef<ReturnType<
      typeof setTimeout
    > | null>(null);
    const lastInputValueRef = useRef<string | null>(null);
    const callbacksRef = useRef({
      expanded,
      onCollapse,
      onMetricsChange,
      onValueChange,
    });

    useLayoutEffect(() => {
      callbacksRef.current = {
        expanded,
        onCollapse,
        onMetricsChange,
        onValueChange,
      };
    }, [expanded, onCollapse, onMetricsChange, onValueChange]);

    const setEditorRef = useCallback(
      (editor: HTMLDivElement | null) => {
        editorRef.current = editor;
        if (typeof forwardedRef === "function") {
          forwardedRef(editor);
        } else if (forwardedRef) {
          forwardedRef.current = editor;
        }
      },
      [forwardedRef],
    );

    const insertText = useCallback((text: string) => {
      const editor = editorRef.current;
      if (!editor) return;

      const wasFocused = document.activeElement === editor;
      editor.focus();

      const selection = window.getSelection();
      if (!selection) return;

      let range: Range;
      if (
        !wasFocused ||
        selection.rangeCount === 0 ||
        !selection.anchorNode ||
        !editor.contains(selection.anchorNode)
      ) {
        range = document.createRange();
        range.selectNodeContents(editor);
        range.collapse(false);
      } else {
        range = selection.getRangeAt(0);
      }

      range.deleteContents();

      const textNode = document.createTextNode(text);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);

      editor.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: text,
        }),
      );
    }, []);

    const captureCaretPosition = useCallback(
      (fallbackScrollTop = 0) => {
        const editor = editorRef.current;
        const lineHeight = singleLineHeightRef.current;
        let caretLine = 0;

        const selection = window.getSelection();
        if (selection && selection.rangeCount > 0 && editor) {
          const range = selection.getRangeAt(0);
          const preCaretRange = range.cloneRange();
          preCaretRange.selectNodeContents(editor);
          preCaretRange.setEnd(range.endContainer, range.endOffset);
          caretLine = preCaretRange.toString().split("\n").length - 1;
        }

        const caretTop = caretLine * lineHeight;
        const viewport = scrollContainerRef?.current;
        const clientHeight = viewport?.clientHeight ?? 0;
        const scrollTop = viewport?.scrollTop ?? fallbackScrollTop;
        const caretRatio =
          lineHeight && clientHeight > 0
            ? Math.min(Math.max((caretTop - scrollTop) / clientHeight, 0), 1)
            : null;

        return { caretTop, caretRatio };
      },
      [scrollContainerRef],
    );

    useImperativeHandle(apiRef, () => ({ insertText, captureCaretPosition }), [
      captureCaretPosition,
      insertText,
    ]);

    const reportMetrics = useCallback((metrics: TextareaInputMetrics) => {
      callbacksRef.current.onMetricsChange?.(metrics);
    }, []);

    const calculateSize = useCallback(() => {
      const editor = editorRef.current;
      if (!autoResize || !editor) return;

      const editorWidth = editor.getBoundingClientRect().width;
      let measurement = measurementRef.current;
      if (!measurement) {
        measurement = editor.cloneNode(false) as HTMLDivElement;
        editor.after(measurement);
        measurementRef.current = measurement;
      }

      const prepareMeasurement = (text: string, width: number) => {
        for (
          let index = measurement.attributes.length - 1;
          index >= 0;
          index -= 1
        ) {
          const attribute = measurement.attributes[index];
          if (!attribute) continue;
          if (
            attribute.name !== "aria-hidden" &&
            !editor.hasAttribute(attribute.name)
          ) {
            measurement.removeAttribute(attribute.name);
          }
        }
        const editorStyle = editor.getAttribute("style") ?? "";
        if (measurementStyleRef.current !== editorStyle) {
          measurement.style.cssText = editorStyle;
          measurementStyleRef.current = editorStyle;
        }
        for (let index = 0; index < editor.attributes.length; index += 1) {
          const attribute = editor.attributes[index];
          if (!attribute) continue;
          if (
            attribute.name !== "id" &&
            attribute.name !== "style" &&
            attribute.name !== "aria-hidden"
          ) {
            if (measurement.getAttribute(attribute.name) === attribute.value) {
              continue;
            }
            measurement.setAttribute(attribute.name, attribute.value);
          }
        }
        if (measurement.hasAttribute("id")) measurement.removeAttribute("id");
        if (measurement.getAttribute("aria-hidden") !== "true") {
          measurement.setAttribute("aria-hidden", "true");
        }
        if (measurement.contentEditable !== "false") {
          measurement.contentEditable = "false";
        }
        if (measurement.textContent !== text) measurement.textContent = text;
        const setMeasurementStyle = (property: string, value: string) => {
          if (measurement.style.getPropertyValue(property) !== value) {
            measurement.style.setProperty(property, value);
          }
        };
        setMeasurementStyle("position", "absolute");
        setMeasurementStyle("left", "-10000px");
        setMeasurementStyle("top", "0px");
        setMeasurementStyle("visibility", "hidden");
        setMeasurementStyle("height", "auto");
        setMeasurementStyle("max-height", "none");
        setMeasurementStyle("width", `${width}px`);
      };

      const scrollContainer = scrollContainerRef?.current ?? null;
      const currentScrollTop = scrollContainer?.scrollTop ?? 0;
      const isAtBottom = scrollContainer
        ? scrollContainer.scrollHeight -
            scrollContainer.scrollTop -
            scrollContainer.clientHeight <
          18
        : false;

      if (singleLineHeightRef.current === 0) {
        prepareMeasurement("A", editorWidth);
        singleLineHeightRef.current = measurement.scrollHeight;
      }

      if (!isAdjustedRef.current) {
        singleLineWidthRef.current = editorWidth;
      }

      const checkWidth =
        isAdjustedRef.current && singleLineWidthRef.current > 0
          ? singleLineWidthRef.current
          : editorWidth;
      prepareMeasurement(currentValueRef.current, checkWidth);
      const checkHeight = measurement.scrollHeight;
      if (measurement.style.width !== `${editorWidth}px`) {
        measurement.style.width = `${editorWidth}px`;
      }
      const nextHeight = Math.max(
        singleLineHeightRef.current,
        measurement.scrollHeight,
      );

      const nextIsAdjusted = checkHeight > singleLineHeightRef.current;
      const nextIsScrollable =
        nextHeight >= singleLineHeightRef.current * maxLines;
      isAdjustedRef.current = nextIsAdjusted;
      editor.style.height = `${nextHeight}px`;

      reportMetrics({
        isAdjusted: nextIsAdjusted,
        isScrollable: nextIsScrollable,
        singleLineHeight: singleLineHeightRef.current,
      });

      if (!nextIsScrollable && callbacksRef.current.expanded) {
        callbacksRef.current.onCollapse?.();
      }

      if (scrollContainer) {
        if (isAtBottom) {
          requestAnimationFrame(() => {
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
          });
        } else {
          scrollContainer.scrollTop = currentScrollTop;
        }
      }
    }, [autoResize, maxLines, reportMetrics, scrollContainerRef]);

    useLayoutEffect(() => {
      const editor = editorRef.current;
      if (!editor) return;

      if (lastInputValueRef.current === currentValue) {
        lastInputValueRef.current = null;
      } else {
        lastInputValueRef.current = null;
        if (editor.innerText !== currentValue) {
          editor.innerText = currentValue;
        }
      }

      calculateSize();
    }, [calculateSize, currentValue]);

    useLayoutEffect(() => {
      const previous = layoutPropsRef.current;
      layoutPropsRef.current = { contentEditable, expanded };
      if (
        previous.contentEditable !== contentEditable ||
        previous.expanded !== expanded
      ) {
        calculateSize();
      }
    }, [calculateSize, contentEditable, expanded]);

    useEffect(() => {
      if (!autoResize) return;

      const editor = editorRef.current;
      if (!editor) return;

      let previousWidth = editor.getBoundingClientRect().width;
      const observer = new ResizeObserver(() => {
        const width = editor.getBoundingClientRect().width;
        if (width === previousWidth) return;
        previousWidth = width;
        calculateSize();
      });
      observer.observe(editor);

      return () => observer.disconnect();
    }, [autoResize, calculateSize]);

    useEffect(() => {
      if (!autoResize) return;

      const visualViewport = window.visualViewport;
      if (!visualViewport) return;

      visualViewport.addEventListener("resize", calculateSize);
      const handleVisualViewportScroll = () => {
        const scrollContainer = scrollContainerRef?.current;
        if (!scrollContainer) return;

        const isAtBottom =
          scrollContainer.scrollHeight -
            scrollContainer.scrollTop -
            scrollContainer.clientHeight <
          18;
        if (isAtBottom) {
          requestAnimationFrame(() => {
            scrollContainer.scrollTop = scrollContainer.scrollHeight;
          });
        }
      };

      visualViewport.addEventListener("scroll", handleVisualViewportScroll);
      return () => {
        visualViewport.removeEventListener("resize", calculateSize);
        visualViewport.removeEventListener(
          "scroll",
          handleVisualViewportScroll,
        );
      };
    }, [autoResize, calculateSize, scrollContainerRef]);

    useEffect(
      () => () => {
        if (pendingLineBreakTimeoutRef.current) {
          clearTimeout(pendingLineBreakTimeoutRef.current);
        }
        measurementRef.current?.remove();
        measurementRef.current = null;
      },
      [],
    );

    const handleInput: InputEventHandler<HTMLDivElement> = (event) => {
      onInput?.(event);
      const rawText = getEditableText(event.currentTarget);
      const inputEvent = event.nativeEvent;
      const isLineBreak =
        inputEvent.inputType === "insertParagraph" ||
        inputEvent.inputType === "insertLineBreak" ||
        Boolean(inputEvent.data?.includes("\n")) ||
        pendingLineBreakRef.current;

      if (pendingLineBreakTimeoutRef.current) {
        clearTimeout(pendingLineBreakTimeoutRef.current);
        pendingLineBreakTimeoutRef.current = null;
      }
      pendingLineBreakRef.current = false;

      const nextValue =
        isLineBreak && !rawText.endsWith("\n") ? `${rawText}\n` : rawText;
      lastInputValueRef.current = nextValue;
      if (value === undefined) setUncontrolledValue(nextValue);
      onValueChange?.(nextValue);
    };

    const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (event) => {
      onKeyDown?.(event);
      if (
        event.nativeEvent.isComposing ||
        isComposingRef.current ||
        event.keyCode === 229 ||
        event.defaultPrevented ||
        !submitOnEnter
      ) {
        return;
      }

      const hasNoModifiers =
        !event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey;

      if (event.key === "Enter" && !canSubmit && !isMobile && hasNoModifiers) {
        event.preventDefault();
        return;
      }

      if (
        event.key === "Enter" &&
        (isMobile || event.shiftKey) &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        pendingLineBreakRef.current = true;
        if (pendingLineBreakTimeoutRef.current) {
          clearTimeout(pendingLineBreakTimeoutRef.current);
        }
        pendingLineBreakTimeoutRef.current = setTimeout(() => {
          pendingLineBreakRef.current = false;
          pendingLineBreakTimeoutRef.current = null;
        }, 0);
        if (isMobile) return;
      }

      if (isMobile) return;

      if (event.key === "Enter" && hasNoModifiers) {
        event.preventDefault();
        onSubmit?.();
        editorRef.current?.focus();
      }
    };

    const handlePaste: ClipboardEventHandler<HTMLDivElement> = (event) => {
      onPaste?.(event);
      if (event.defaultPrevented) return;

      event.preventDefault();
      const text = event.clipboardData.getData("text/plain");
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      range.deleteContents();
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      selection.removeAllRanges();
      selection.addRange(range);

      event.currentTarget.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: text,
        }),
      );
    };

    const handleCompositionStart: CompositionEventHandler<HTMLDivElement> = (
      event,
    ) => {
      isComposingRef.current = true;
      onCompositionStart?.(event);
    };

    const handleCompositionEnd: CompositionEventHandler<HTMLDivElement> = (
      event,
    ) => {
      onCompositionEnd?.(event);
      setTimeout(() => {
        isComposingRef.current = false;
      }, 0);
    };

    return (
      <motion.div
        {...props}
        ref={setEditorRef}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        contentEditable={contentEditable}
        suppressContentEditableWarning
        spellCheck={spellCheck}
        data-placeholder={placeholder}
        aria-multiline="true"
        className={cn(
          "block outline-none overflow-y-clip resize-none w-full min-w-0 wrap-anywhere whitespace-break-spaces",
          "empty:before:content-[attr(data-placeholder)] empty:before:text-fore-9 empty:before:pointer-events-none",
          className,
        )}
      />
    );
  },
);

TextareaInput.displayName = "TextareaInput";

export interface TextareaProps
  extends Omit<HTMLMotionProps<"form">, "children" | "onSubmit"> {
  archiveReady?: boolean;
  expanded?: boolean;
  files?: AttachedFile[];
  isChatEmpty?: boolean;
  isLoading?: boolean;
  isMobile?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  onFilesChange?: Dispatch<SetStateAction<AttachedFile[]>>;
  onStop?: () => void;
  onSubmit?: (
    data: TextareaSubmitData,
    onAccepted: () => void,
  ) => void | Promise<void>;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  value?: string;
}

export const Textarea = ({
  archiveReady = true,
  className,
  expanded,
  files,
  isChatEmpty = false,
  isLoading = false,
  isMobile = false,
  onExpandedChange,
  onFilesChange,
  onStop,
  onSubmit,
  onValueChange,
  placeholder,
  value,
  ...formProps
}: TextareaProps) => {
  const [uncontrolledValue, setUncontrolledValue] = useState(value ?? "");
  const currentValue = value ?? uncontrolledValue;
  const valuePropsRef = useRef({ value, onValueChange });
  valuePropsRef.current = { value, onValueChange };
  const [uncontrolledFiles, setUncontrolledFiles] = useState<AttachedFile[]>(
    [],
  );
  const currentFiles = files ?? uncontrolledFiles;
  const [uncontrolledExpanded, setUncontrolledExpanded] = useState(false);
  const isExpanded = expanded ?? uncontrolledExpanded;
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);
  const [textareaMetrics, setTextareaMetrics] = useState<TextareaInputMetrics>({
    isAdjusted: false,
    isScrollable: false,
    singleLineHeight: 0,
  });
  const isAdjusted = !isVoiceRecording && textareaMetrics.isAdjusted;
  const isScrollable = !isVoiceRecording && textareaMetrics.isScrollable;
  const singleLineHeight = textareaMetrics.singleLineHeight;
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [dragFileCount, setDragFileCount] = useState(0);

  const formRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const textareaApiRef = useRef<TextareaInputHandle>(null);
  const voiceVisualizerRef = useRef<HTMLCanvasElement>(null);
  const voiceSessionRef = useRef<VoiceInputSession | null>(null);
  const voiceStartPendingRef = useRef(false);
  const voiceBaseValueRef = useRef("");
  const filesScrollLeftRef = useRef(0);
  const dragCounterRef = useRef(0);
  const scrollTopRef = useRef(0);
  const pendingCaretRef = useRef<{
    caretTop: number;
    caretRatio: number | null;
  } | null>(null);

  const setValue = useCallback((nextValue: string) => {
    if (valuePropsRef.current.value === undefined) {
      setUncontrolledValue(nextValue);
    }
    valuePropsRef.current.onValueChange?.(nextValue);
  }, []);

  const updateFiles = useCallback(
    (action: SetStateAction<AttachedFile[]>) => {
      if (files === undefined) setUncontrolledFiles(action);
      onFilesChange?.(action);
    },
    [files, onFilesChange],
  );

  const setExpanded = useCallback(
    (nextExpanded: boolean) => {
      if (expanded === undefined) setUncontrolledExpanded(nextExpanded);
      onExpandedChange?.(nextExpanded);
    },
    [expanded, onExpandedChange],
  );

  const trimmedValue = currentValue.trim();
  const hasText = trimmedValue.length > 0;
  const hasValue = currentValue.length > 0;
  const hasFiles = currentFiles.length > 0;
  const hasInput = hasText || hasFiles;
  const isVoiceInputActive = isVoiceRecording;

  const handleTextareaScroll = useCallback((viewport: HTMLDivElement) => {
    scrollTopRef.current = viewport.scrollTop;
  }, []);
  const handleTextareaInit = useCallback((element: HTMLDivElement) => {
    const pending = pendingCaretRef.current;
    const caretTop = pending?.caretTop ?? 0;
    const caretRatio = pending?.caretRatio ?? null;
    pendingCaretRef.current = null;

    const restore = () => {
      const maxScrollTop = Math.max(
        element.scrollHeight - element.clientHeight,
        0,
      );
      const target =
        caretRatio !== null
          ? caretTop - caretRatio * element.clientHeight
          : scrollTopRef.current;
      const clamped = Math.min(Math.max(target, 0), maxScrollTop);
      element.scrollTop = clamped;
      scrollTopRef.current = clamped;
    };

    restore();
    const timer = setTimeout(restore, 500);
    return () => clearTimeout(timer);
  }, []);
  const handleFilesScroll = useCallback((viewport: HTMLDivElement) => {
    filesScrollLeftRef.current = viewport.scrollLeft;
  }, []);
  const handleFilesInit = useCallback((element: HTMLDivElement) => {
    if (filesScrollLeftRef.current > 0) {
      element.scrollLeft = filesScrollLeftRef.current;
    }
    return undefined;
  }, []);

  const { elementRef: scrollContainerRef } = useNativeScroll<HTMLDivElement>(
    {
      axis: "y",
      onScroll: handleTextareaScroll,
      onInit: handleTextareaInit,
    },
    [isExpanded],
  );

  const { elementRef: filesScrollRef } = useNativeScroll<HTMLDivElement>(
    {
      axis: "x",
      onScroll: handleFilesScroll,
      onInit: handleFilesInit,
    },
    [hasFiles],
  );

  const handleFilesAdded = useCallback(
    (newFiles: FileList | File[], source: AttachedFile["source"] = "input") => {
      const newAttachedFiles: AttachedFile[] = Array.from(newFiles).map(
        (file) => ({
          id:
            typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
          file,
          source,
        }),
      );
      updateFiles((previous) => [...previous, ...newAttachedFiles]);
    },
    [updateFiles],
  );

  const handleFileInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      if (event.target.files?.length) handleFilesAdded(event.target.files);
      event.target.value = "";
      requestAnimationFrame(() => editorRef.current?.focus());
    },
    [handleFilesAdded],
  );

  const handleRemoveFile = useCallback(
    (index: number) => {
      updateFiles((previous) =>
        previous.filter((_, fileIndex) => fileIndex !== index),
      );
    },
    [updateFiles],
  );

  const handleClearFiles = useCallback(() => updateFiles([]), [updateFiles]);
  const handleClearText = useCallback(() => {
    setValue("");
    setExpanded(false);
    editorRef.current?.focus();
  }, [setExpanded, setValue]);

  const captureCaretPosition = useCallback(() => {
    pendingCaretRef.current =
      textareaApiRef.current?.captureCaretPosition(scrollTopRef.current) ??
      null;
  }, []);

  const toggleComposerExpanded = useCallback(() => {
    setExpanded(!isExpanded);
  }, [isExpanded, setExpanded]);

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSubmit?.(
      { text: currentValue, files: currentFiles, isVoiceRecording },
      () => {
        if (isMobile) editorRef.current?.blur();
      },
    );
  };

  const handleStopVoiceInput = useCallback(
    (discardTranscript = false) => {
      const session = voiceSessionRef.current;
      if (!session) return;

      session.recording = false;
      if (discardTranscript) {
        session.cancelled = true;
        session.recognition.onresult = null;
        session.recognition.onerror = null;
        session.recognition.onend = null;
        try {
          session.recognition.abort();
        } catch (error) {
          console.warn("Speech recognition abort failed:", error);
        }
        releaseVoiceMedia(session);
        voiceSessionRef.current = null;
        setValue(voiceBaseValueRef.current);
        setIsVoiceRecording(false);
        return;
      }

      try {
        session.recognition.stop();
      } catch (error) {
        console.warn("Speech recognition stop failed:", error);
        releaseVoiceMedia(session);
        voiceSessionRef.current = null;
        setIsVoiceRecording(false);
      }
    },
    [setValue],
  );

  const startVoiceInput = useCallback(async () => {
    if (voiceSessionRef.current || voiceStartPendingRef.current || isLoading) {
      return;
    }

    voiceStartPendingRef.current = true;
    voiceBaseValueRef.current = currentValue;
    setValue(voiceBaseValueRef.current);
    let stream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    let session: VoiceInputSession | null = null;

    try {
      const speechWindow = window as BrowserSpeechRecognitionWindow;
      const SpeechRecognition =
        speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        throw new Error("Browser speech recognition is not supported.");
      }
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioContext) {
        throw new Error("Microphone input is not supported.");
      }

      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContext = new AudioContext();
      if (audioContext.state === "suspended") await audioContext.resume();
      const source = audioContext.createMediaStreamSource(stream);
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 1024;
      source.connect(analyser);

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "ja-JP";
      const activeSession: VoiceInputSession = {
        stream,
        audioContext,
        source,
        analyser,
        recognition,
        cancelled: false,
        recording: true,
        mediaReleased: false,
        networkRetries: 0,
      };
      session = activeSession;
      voiceSessionRef.current = activeSession;
      setExpanded(false);
      setIsVoiceRecording(true);

      recognition.onresult = (event) => {
        if (activeSession.cancelled) return;
        activeSession.networkRetries = 0;
        let transcript = "";
        for (let index = 0; index < event.results.length; index += 1) {
          transcript += event.results[index]?.[0]?.transcript ?? "";
        }
        const base = voiceBaseValueRef.current;
        const baseLastCharacter = base.at(-1) ?? "";
        const firstCharacter = transcript[0] ?? "";
        const joinsWithoutSpace =
          /[\u3000-\u30ff\u3400-\u9fff]/.test(baseLastCharacter) &&
          /[\u3000-\u30ff\u3400-\u9fff]/.test(firstCharacter);
        const separator =
          base &&
          transcript &&
          !/\s$/.test(base) &&
          !/^\s/.test(transcript) &&
          !joinsWithoutSpace
            ? " "
            : "";
        setValue(`${base}${separator}${transcript}`);
      };
      recognition.onerror = (event) => {
        if (activeSession.cancelled || !activeSession.recording) return;
        if (event.error === "no-speech") return;
        if (event.error === "network" && activeSession.networkRetries < 1) {
          activeSession.networkRetries += 1;
          console.warn("Browser speech recognition network error; retrying.");
          return;
        }
        console.warn("Browser speech recognition failed:", event.error);
        activeSession.recording = false;
      };
      recognition.onend = () => {
        if (activeSession.recording && !activeSession.cancelled) {
          try {
            recognition.start();
            return;
          } catch (error) {
            console.warn("Speech recognition restart failed:", error);
            activeSession.recording = false;
          }
        }
        releaseVoiceMedia(activeSession);
        if (voiceSessionRef.current === activeSession) {
          voiceSessionRef.current = null;
        }
        setIsVoiceRecording(false);
      };

      recognition.start();
    } catch (error) {
      if (session) {
        session.cancelled = true;
        session.recording = false;
        session.recognition.onresult = null;
        session.recognition.onerror = null;
        session.recognition.onend = null;
        try {
          session.recognition.abort();
        } catch (cleanupError) {
          console.warn("Speech recognition cleanup failed:", cleanupError);
        }
        releaseVoiceMedia(session);
        if (voiceSessionRef.current === session) {
          voiceSessionRef.current = null;
        }
      } else {
        for (const track of stream?.getTracks() ?? []) track.stop();
        if (audioContext && audioContext.state !== "closed") {
          void audioContext.close().catch((cleanupError: unknown) => {
            console.warn("Audio context cleanup failed:", cleanupError);
          });
        }
      }
      console.warn("Microphone startup failed:", error);
      setIsVoiceRecording(false);
    } finally {
      voiceStartPendingRef.current = false;
    }
  }, [currentValue, isLoading, setExpanded, setValue]);

  const cancelVoiceInput = useCallback(
    () => handleStopVoiceInput(true),
    [handleStopVoiceInput],
  );

  useEffect(() => () => handleStopVoiceInput(true), [handleStopVoiceInput]);

  const handleTakeScreenshot = useCallback(async () => {
    let stream: MediaStream | null = null;
    let bitmap: ImageBitmap | null = null;
    const releaseStream = () => {
      if (!stream) return;
      for (const track of stream.getTracks()) track.stop();
      stream = null;
    };

    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { displaySurface: "browser" },
      });
      const track = stream.getVideoTracks()[0];
      if (!track) {
        throw new Error("No video track was returned for the screenshot.");
      }
      const ImageCaptureClass = (
        window as unknown as { ImageCapture?: ImageCaptureConstructor }
      ).ImageCapture;

      if (!ImageCaptureClass) {
        throw new Error("ImageCapture API is not supported in this browser.");
      }

      const imageCapture = new ImageCaptureClass(track);
      bitmap = await imageCapture.grabFrame();
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;

      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("A 2D canvas context is not available.");
      }
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      bitmap = null;
      releaseStream();

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error("Failed to encode the screenshot."));
          }
        }, "image/png");
      });
      handleFilesAdded(
        [
          new File([blob], `screenshot-${Date.now()}.png`, {
            type: "image/png",
          }),
        ],
        "input",
      );
    } catch (error) {
      console.warn("Screenshot capture cancelled or failed:", error);
    } finally {
      try {
        bitmap?.close();
      } finally {
        releaseStream();
      }
    }
  }, [handleFilesAdded]);

  const handlePasteClipboardAsFile = useCallback(async () => {
    try {
      const fetchedFiles: File[] = [];

      if (navigator.clipboard?.read) {
        const clipboardItems = await navigator.clipboard.read();

        for (const item of clipboardItems) {
          for (const type of item.types) {
            const blob = await item.getType(type);
            const now = Date.now();

            if (type.startsWith("image/")) {
              const ext = type.split("/")[1] || "png";
              fetchedFiles.push(
                new File([blob], `pasted-${now}.${ext}`, { type }),
              );
            } else if (type === "text/plain") {
              const text = await blob.text();
              if (text.trim()) {
                fetchedFiles.push(
                  new File([text], `pasted-${now}.txt`, { type: "text/plain" }),
                );
              }
            } else if (type !== "text/html") {
              const ext = type.split("/")[1] || "bin";
              fetchedFiles.push(
                new File([blob], `pasted-${now}.${ext}`, { type }),
              );
            }
          }
        }
      } else if (navigator.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text.trim()) {
          fetchedFiles.push(
            new File([text], `pasted-${Date.now()}.txt`, {
              type: "text/plain",
            }),
          );
        }
      }

      if (fetchedFiles.length > 0) handleFilesAdded(fetchedFiles, "paste");
    } catch (error) {
      console.error("Failed to read clipboard contents: ", error);
    }
  }, [handleFilesAdded]);

  const handleGlobalPaste = useCallback(
    (event: ClipboardEvent) => {
      const activeElement = document.activeElement;
      const isInputFocused =
        activeElement?.tagName === "INPUT" ||
        activeElement?.tagName === "TEXTAREA" ||
        (activeElement as HTMLElement)?.isContentEditable;

      if (isInputFocused && activeElement !== editorRef.current) return;

      const clipboardData = event.clipboardData;
      if (!clipboardData) return;

      if (clipboardData.files.length > 0) {
        event.preventDefault();
        const now = Date.now();
        const pastedFiles = Array.from(clipboardData.files).map(
          (file, index) => {
            const ext = file.name.includes(".")
              ? file.name.split(".").pop()
              : "bin";
            return new File([file], `pasted-${now}-${index}.${ext}`, {
              type: file.type,
            });
          },
        );
        handleFilesAdded(pastedFiles, "paste");
        return;
      }

      if (!isInputFocused) {
        const text = clipboardData.getData("text/plain");
        if (text) {
          event.preventDefault();
          textareaApiRef.current?.insertText(text);
        }
      }
    },
    [handleFilesAdded],
  );

  useEffect(() => {
    window.addEventListener("paste", handleGlobalPaste);
    return () => window.removeEventListener("paste", handleGlobalPaste);
  }, [handleGlobalPaste]);

  useEffect(() => {
    const hasFilesCheck = (event: DragEvent) => {
      const transfer = event.dataTransfer;
      if (!transfer) return false;
      if (transfer.files.length > 0) return true;
      for (let index = 0; index < transfer.types.length; index += 1) {
        if (transfer.types[index] === "Files") return true;
      }
      return false;
    };
    const getActualFileCount = (event: DragEvent) => {
      if (!event.dataTransfer) return 0;
      if (event.dataTransfer.items.length > 0) {
        let count = 0;
        for (
          let index = 0;
          index < event.dataTransfer.items.length;
          index += 1
        ) {
          if (event.dataTransfer.items[index]?.kind === "file") count += 1;
        }
        return count;
      }
      return event.dataTransfer.files.length;
    };
    const handleDragEnter = (event: DragEvent) => {
      if (!hasFilesCheck(event)) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current += 1;
      const count = getActualFileCount(event);
      setIsDragOver(true);
      if (count > 0) {
        setDragFileCount((current) => (current === count ? current : count));
      }
    };
    const handleDragOver = (event: DragEvent) => {
      if (!hasFilesCheck(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      const count = getActualFileCount(event);
      if (count > 0) {
        setDragFileCount((current) => (current === count ? current : count));
      }
    };
    const handleDragLeave = (event: DragEvent) => {
      if (!hasFilesCheck(event) && dragCounterRef.current === 0) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current -= 1;
      if (dragCounterRef.current <= 0) {
        dragCounterRef.current = 0;
        setIsDragOver(false);
        setDragFileCount(0);
      }
    };
    const handleDrop = (event: DragEvent) => {
      if (!hasFilesCheck(event)) return;
      event.preventDefault();
      event.stopPropagation();
      dragCounterRef.current = 0;
      setIsDragOver(false);
      setDragFileCount(0);

      const transfer = event.dataTransfer;
      if (!transfer) return;
      const droppedFiles: File[] = [];
      if (transfer.files.length > 0) {
        for (let index = 0; index < transfer.files.length; index += 1) {
          const file = transfer.files[index];
          if (file) droppedFiles.push(file);
        }
      } else if (transfer.items.length > 0) {
        for (let index = 0; index < transfer.items.length; index += 1) {
          const item = transfer.items[index];
          if (item?.kind !== "file") continue;
          const file = item.getAsFile();
          if (file) droppedFiles.push(file);
        }
      }
      if (droppedFiles.length > 0) handleFilesAdded(droppedFiles, "drag");
    };

    window.addEventListener("dragenter", handleDragEnter);
    window.addEventListener("dragover", handleDragOver);
    window.addEventListener("dragleave", handleDragLeave);
    window.addEventListener("drop", handleDrop);
    return () => {
      window.removeEventListener("dragenter", handleDragEnter);
      window.removeEventListener("dragover", handleDragOver);
      window.removeEventListener("dragleave", handleDragLeave);
      window.removeEventListener("drop", handleDrop);
    };
  }, [handleFilesAdded]);

  useEffect(() => {
    if (hasValue) return;
    const interval = setInterval(
      () =>
        setPlaceholderIndex((previous) => (previous + 1) % PLACEHOLDERS.length),
      5000,
    );
    return () => clearInterval(interval);
  }, [hasValue]);

  useEffect(() => {
    const handleTextInputShortcut = (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const isInputFocused =
        activeElement?.tagName === "INPUT" ||
        activeElement?.tagName === "TEXTAREA" ||
        (activeElement as HTMLElement)?.isContentEditable;
      if (
        !isInputFocused &&
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        editorRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleTextInputShortcut);
    return () => window.removeEventListener("keydown", handleTextInputShortcut);
  }, []);

  const pageShortcutHandlers = useMemo(
    () => ({
      askPasteFile: () => handlePasteClipboardAsFile(),
      askToggleComposer: () => {
        if (isScrollable || isExpanded) {
          captureCaretPosition();
          toggleComposerExpanded();
        }
      },
      askSend: () => {
        if (hasInput) formRef.current?.requestSubmit();
      },
      askClearFiles: handleClearFiles,
    }),
    [
      isScrollable,
      isExpanded,
      hasInput,
      captureCaretPosition,
      toggleComposerExpanded,
      handleClearFiles,
      handlePasteClipboardAsFile,
    ],
  );
  const composerShortcutHandlers = useMemo(
    () => ({ askClearText: handleClearText }),
    [handleClearText],
  );

  useKeyboardShortcuts({
    scope: ASK_PAGE_SHORTCUT_SCOPE,
    handlers: pageShortcutHandlers,
    dependencies: [
      isScrollable,
      isExpanded,
      hasInput,
      captureCaretPosition,
      toggleComposerExpanded,
      handleClearFiles,
      handlePasteClipboardAsFile,
    ],
  });

  useKeyboardShortcuts({
    scope: ASK_COMPOSER_SHORTCUT_SCOPE,
    target: editorRef,
    handlers: composerShortcutHandlers,
    dependencies: [handleClearText],
  });

  useEffect(() => {
    if (!isVoiceRecording) return;
    const session = voiceSessionRef.current;
    const canvas = voiceVisualizerRef.current;
    const context = canvas?.getContext("2d");
    if (!session || !canvas || !context) return;

    const samples = new Uint8Array(session.analyser.fftSize);
    const bars = new Float32Array(48);
    let lastBarUpdate = 0;
    let frame = 0;
    let visualizerColor = getComputedStyle(canvas).color;
    const themeObserver = new MutationObserver(() => {
      visualizerColor = getComputedStyle(canvas).color;
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
    const draw = (timestamp: number) => {
      if (session.cancelled || !session.recording) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const pixelRatio = window.devicePixelRatio || 1;
      if (
        canvas.width !== Math.round(width * pixelRatio) ||
        canvas.height !== Math.round(height * pixelRatio)
      ) {
        canvas.width = Math.round(width * pixelRatio);
        canvas.height = Math.round(height * pixelRatio);
      }
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      session.analyser.getByteTimeDomainData(samples);

      if (timestamp - lastBarUpdate >= 45) {
        let energy = 0;
        for (const sample of samples) {
          const amplitude = (sample - 128) / 128;
          energy += amplitude * amplitude;
        }
        bars.copyWithin(0, 1);
        bars[bars.length - 1] = Math.min(
          Math.sqrt(energy / samples.length) * 4,
          1,
        );
        lastBarUpdate = timestamp;
      }

      context.clearRect(0, 0, width, height);
      context.fillStyle = visualizerColor;
      const gap = 3;
      const barWidth = Math.max(
        (width - gap * (bars.length - 1)) / bars.length,
        1,
      );
      for (let index = 0; index < bars.length; index += 1) {
        const barHeight = Math.max(2, (bars[index] ?? 0) * (height - 4));
        context.fillRect(
          index * (barWidth + gap),
          (height - barHeight) / 2,
          barWidth,
          barHeight,
        );
      }
      frame = requestAnimationFrame(draw);
    };

    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
    };
  }, [isVoiceRecording]);

  const onMetricsChange = useCallback((metrics: TextareaInputMetrics) => {
    setTextareaMetrics((current) =>
      current.isAdjusted === metrics.isAdjusted &&
      current.isScrollable === metrics.isScrollable &&
      current.singleLineHeight === metrics.singleLineHeight
        ? current
        : metrics,
    );
  }, []);
  const handleCollapseTextarea = useCallback(
    () => setExpanded(false),
    [setExpanded],
  );

  const toggleVoiceInput = isVoiceRecording
    ? () => handleStopVoiceInput()
    : startVoiceInput;

  const formTransition = TRANSITION as Transition;

  return (
    <>
      <AnimatePresence mode="popLayout" initial={false}>
        {isDragOver && (
          <motion.div
            key="drag-over"
            initial={{ opacity: 0, backdropFilter: "blur(0)" }}
            animate={{ opacity: 1, backdropFilter: "blur(1rem)" }}
            exit={{ opacity: 0, backdropFilter: "blur(0)" }}
            transition={formTransition}
            className="transparency-effect fixed inset-0 p-2 bg-back-0/50 z-1000 pointer-events-none flex items-center justify-center"
          >
            <div className="animate-pulse flex flex-col gap-2 items-center justify-center size-full border-2 border-dashed border-fore-1 rounded-4xl">
              <Paperclip
                className="text-fore-1 text-shadow-lg animate-bounce"
                size={64}
              />
              <p className="text-center text-2xl text-fore-1 text-shadow-lg">
                {dragFileCount}ファイルをドロップして添付！
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.form
        {...formProps}
        onSubmit={handleFormSubmit}
        ref={formRef}
        key="form-area"
        layout
        transition={TRANSITION}
        className={cn(
          `flex-none grid gap-1 w-full items-center border border-back-5 shadow-lg bg-back-1 p-2 overflow-clip rounded-4xl ${
            isExpanded ? "h-full" : "max-h-full"
          } ${
            isVoiceRecording
              ? hasFiles
                ? hasText
                  ? "grid-cols-[auto_minmax(0,1fr)_auto_auto] grid-rows-[auto_auto_auto]"
                  : "grid-cols-[auto_minmax(0,1fr)_auto_auto] grid-rows-[auto_auto]"
                : "grid-cols-[auto_minmax(0,1fr)_auto_auto] grid-rows-[auto_auto]"
              : hasFiles
                ? isAdjusted || isExpanded
                  ? "grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_auto_1fr_auto]"
                  : hasValue
                    ? "grid-cols-[auto_minmax(0,1fr)_auto_auto_auto] grid-rows-[auto_auto]"
                    : "grid-cols-[auto_minmax(0,1fr)_auto_auto] grid-rows-[auto_auto]"
                : isAdjusted || isExpanded
                  ? "grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_1fr_auto]"
                  : hasValue
                    ? "grid-cols-[auto_minmax(0,1fr)_auto_auto_auto]"
                    : "grid-cols-[auto_minmax(0,1fr)_auto_auto]"
          } ${isChatEmpty ? "max-md:mt-auto" : "mt-auto"}`,
          className,
        )}
      >
        <motion.div
          key="attachment-action"
          layout="position"
          transition={TRANSITION}
          className={`${
            isVoiceRecording
              ? hasFiles
                ? hasText
                  ? "col-start-1 row-start-3"
                  : "col-start-1 row-start-2"
                : hasText
                  ? "col-start-1 row-start-2"
                  : "col-start-1 row-start-1"
              : hasFiles
                ? isAdjusted || isExpanded
                  ? "col-start-1 row-start-4"
                  : "col-start-1 row-start-2"
                : isAdjusted || isExpanded
                  ? "col-start-1 row-start-3"
                  : "col-start-1 row-start-1"
          }`}
        >
          {isVoiceInputActive ? (
            <Tooltip content="音声入力を取り消して文字起こしを消去">
              <Button
                onPress={cancelVoiceInput}
                aria-label="Cancel voice input"
                shape="square"
              >
                <X />
              </Button>
            </Tooltip>
          ) : (
            <Tooltip
              content="添付"
              shortcut={SHORTCUTS.pages.ask.page.askAttach}
            >
              <Menu.Trigger>
                <Button
                  aria-label="Attatch"
                  shape="square"
                  className="bg-back-2"
                >
                  <Plus className="text-fore-1" />
                </Button>

                <Menu.Content
                  triggerRef={formRef}
                  placement="top start"
                  offset={8}
                >
                  {isMobile ? (
                    <Menu.Section className="grid grid-cols-2 gap-2">
                      <Menu.Item
                        icon={<Paperclip />}
                        className="h-20 flex flex-col justify-center items-center"
                        onAction={() => fileInputRef.current?.click()}
                      >
                        ファイル
                      </Menu.Item>
                      <Menu.Item
                        icon={<Camera />}
                        className="h-20 flex flex-col justify-center items-center"
                        onAction={() => cameraInputRef.current?.click()}
                      >
                        カメラ
                      </Menu.Item>
                    </Menu.Section>
                  ) : (
                    <>
                      <Menu.Item
                        icon={<Paperclip />}
                        shortcut={SHORTCUTS.pages.ask.page.askPasteFileMenu}
                        onAction={() => fileInputRef.current?.click()}
                      >
                        ファイルを添付
                      </Menu.Item>
                      <Menu.Item
                        onAction={handleTakeScreenshot}
                        icon={<Camera />}
                      >
                        スクリーンショットを撮影
                      </Menu.Item>
                    </>
                  )}

                  <Menu.Separator />

                  <Menu.SubmenuTrigger>
                    <Menu.Item icon={<Folder />}>プロジェクトに追加</Menu.Item>
                    <Menu.Content mobileSheet={false}>
                      <Menu.Item>プロジェクト A</Menu.Item>
                      <Menu.Item>プロジェクト B</Menu.Item>
                    </Menu.Content>
                  </Menu.SubmenuTrigger>

                  <Menu.Item icon={<Puzzle />}>スキル</Menu.Item>
                  <Menu.Item icon={<Plug />}>コネクタを追加</Menu.Item>
                  <Menu.Item icon={<Zap />}>プラグインを追加...</Menu.Item>

                  <Menu.Separator />

                  <Menu.Section
                    selectionMode="single"
                    defaultSelectedKeys={["web-search"]}
                  >
                    <Menu.Item id="web-search" icon={<Globe />}>
                      ウェブ検索
                    </Menu.Item>
                  </Menu.Section>
                </Menu.Content>
              </Menu.Trigger>
            </Tooltip>
          )}
        </motion.div>

        <input
          key="file-input"
          onChange={handleFileInputChange}
          ref={fileInputRef}
          type="file"
          multiple
          hidden
        />
        <input
          key="camera-input"
          onChange={handleFileInputChange}
          ref={cameraInputRef}
          type="file"
          accept="image/*,video/*"
          capture="environment"
          hidden
        />

        <AnimatePresence
          key="file-list-presence"
          mode="popLayout"
          initial={false}
        >
          {hasFiles && (
            <motion.div
              key="file-list"
              ref={filesScrollRef}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={TRANSITION}
              className={`flex items-center justify-center p-2 w-full ${
                isVoiceRecording
                  ? "col-start-1 col-span-4 row-start-1"
                  : "col-start-1 row-start-1"
              } ${
                isVoiceRecording
                  ? ""
                  : isAdjusted || isExpanded
                    ? "col-span-2"
                    : hasValue
                      ? "col-span-4"
                      : "col-span-3"
              }`}
            >
              <motion.div
                layout="position"
                transition={TRANSITION}
                className="flex flex-row flex-nowrap justify-start items-center gap-2 w-full"
              >
                <AnimatePresence mode="popLayout" initial={false}>
                  {currentFiles.map(({ id, file }, fileIndex) => (
                    <motion.div
                      key={id}
                      layout="position"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={TRANSITION}
                      className={`group ${FILE_TILE_CLASS} focus-within:border-2 focus-within:border-fore-1`}
                    >
                      <Tooltip content={file.name} placement="bottom">
                        <Button
                          onKeyDown={(event) => {
                            if (
                              event.key === "Backspace" ||
                              event.key === "Delete"
                            ) {
                              event.preventDefault();
                              handleRemoveFile(fileIndex);
                            }
                          }}
                          aria-label={file.name}
                          className="size-full scale-100! [&>*:not(:first-child)]:scale-100!"
                        >
                          <AttachedFilePreview file={file} />
                        </Button>
                      </Tooltip>

                      <Tooltip
                        content="削除"
                        placement="left"
                        shortcut={SHORTCUTS.pages.ask.page.askRemoveAttachment}
                      >
                        <Button
                          onPress={() => handleRemoveFile(fileIndex)}
                          aria-label="Remove the file"
                          shape="square"
                          className="absolute top-1 right-1 border border-back-5 bg-back-3 md:opacity-0 max-md:opacity-100 group-focus-within:opacity-100 md:group-hover:opacity-100"
                        >
                          <X />
                        </Button>
                      </Tooltip>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence
          key="clear-files-presence"
          mode="popLayout"
          initial={false}
        >
          {hasFiles && !isVoiceRecording && (
            <motion.div
              key="clear-files"
              layout="position"
              initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
              transition={TRANSITION}
              className={`row-start-1 ${
                isAdjusted || isExpanded
                  ? "col-start-3"
                  : hasValue
                    ? "col-start-5"
                    : "col-start-4"
              }`}
            >
              <Tooltip
                content="消去"
                placement="left"
                shortcut={SHORTCUTS.pages.ask.page.askClearFiles}
              >
                <Button
                  onPress={handleClearFiles}
                  aria-label="Clear Files"
                  shape="square"
                >
                  <Trash2 />
                </Button>
              </Tooltip>
            </motion.div>
          )}
        </AnimatePresence>

        {isVoiceRecording && (
          <canvas
            key="voice-visualizer"
            ref={voiceVisualizerRef}
            role="img"
            aria-label="音声入力ビジュアライザー"
            className={`col-start-2 w-full h-9 text-fore-3 ${
              hasText
                ? hasFiles
                  ? "row-start-3"
                  : "row-start-2"
                : hasFiles
                  ? "row-start-2"
                  : "row-start-1"
            }`}
          />
        )}

        <motion.div
          key="editor"
          layout="position"
          transition={TRANSITION}
          className={`relative w-full min-w-0 flex flex-col justify-start items-start ${
            isExpanded ? "h-full" : "[--scroll-fade-size:2.5rem]"
          } ${
            isVoiceRecording
              ? hasFiles
                ? hasText
                  ? "col-start-1 col-span-4 row-start-2"
                  : "col-start-2 row-start-2"
                : hasText
                  ? "col-start-1 col-span-4 row-start-1"
                  : "col-start-2 row-start-1"
              : hasFiles
                ? isAdjusted || isExpanded
                  ? "col-start-1 col-span-2 row-start-2 row-span-2"
                  : "col-start-2 row-start-2"
                : isAdjusted || isExpanded
                  ? "col-start-1 col-span-2 row-start-1 row-span-2"
                  : "col-start-2 row-start-1"
          }`}
        >
          {!hasValue && !isVoiceRecording && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={placeholderIndex}
                layout={false}
                initial={
                  {
                    "--mask-x": "100%",
                  } as import("motion/react").TargetAndTransition
                }
                animate={
                  {
                    "--mask-x": "50%",
                  } as import("motion/react").TargetAndTransition
                }
                exit={
                  {
                    "--mask-x": "0%",
                  } as import("motion/react").TargetAndTransition
                }
                transition={THEME}
                aria-hidden="true"
                style={{
                  maskImage:
                    "linear-gradient(to right, transparent 0%, transparent 15%, black 30%, black 70%, transparent 85%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to right, transparent 0%, transparent 15%, black 30%, black 70%, transparent 85%, transparent 100%)",
                  maskSize: "500% 100%",
                  WebkitMaskSize: "500% 100%",
                  maskRepeat: "no-repeat",
                  WebkitMaskRepeat: "no-repeat",
                  maskPosition: "var(--mask-x) 0%",
                  WebkitMaskPosition: "var(--mask-x) 0%",
                }}
                className="absolute inset-0 p-2 w-full pointer-events-none text-fore-9 truncate block"
              >
                {placeholder ?? PLACEHOLDERS[placeholderIndex]}
              </motion.span>
            </AnimatePresence>
          )}

          {isVoiceRecording && (
            <output className="sr-only" aria-live="polite">
              音声を文字起こししています
            </output>
          )}

          <motion.div
            ref={scrollContainerRef}
            layout="position"
            transition={TRANSITION}
            className={`p-2 flex justify-center items-start relative w-full min-w-0 ${
              isExpanded ? "h-full max-h-full" : ""
            } ${isVoiceRecording && !hasText ? "hidden" : ""}`}
            style={
              !isExpanded && singleLineHeight > 0
                ? { maxHeight: `${singleLineHeight * 5 + 16}px` }
                : undefined
            }
          >
            <TextareaInput
              ref={editorRef}
              apiRef={textareaApiRef}
              value={currentValue}
              onValueChange={setValue}
              autoResize
              maxLines={5}
              expanded={isExpanded}
              isMobile={isMobile}
              canSubmit={hasInput}
              submitOnEnter
              onSubmit={() => formRef.current?.requestSubmit()}
              onMetricsChange={onMetricsChange}
              onCollapse={handleCollapseTextarea}
              scrollContainerRef={scrollContainerRef}
              autoFocus
              contentEditable={!isVoiceInputActive}
              spellCheck={false}
              id="prompt"
            />
          </motion.div>
        </motion.div>

        <AnimatePresence
          key="clear-text-presence"
          mode="popLayout"
          initial={false}
        >
          {hasValue && !isVoiceInputActive && (
            <motion.div
              key="clear-text"
              layout="position"
              initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
              transition={TRANSITION}
              className={`${
                isVoiceRecording
                  ? hasFiles
                    ? hasText
                      ? "col-start-3 row-start-3 justify-self-end"
                      : "col-start-3 row-start-2 justify-self-end"
                    : hasText
                      ? "col-start-3 row-start-2"
                      : "col-start-3 row-start-1"
                  : hasFiles
                    ? isAdjusted || isExpanded
                      ? "col-start-3 row-start-2 justify-self-end"
                      : "col-start-3 row-start-2"
                    : isAdjusted || isExpanded
                      ? "col-start-3 row-start-1 justify-self-end"
                      : "col-start-3 row-start-1"
              }`}
            >
              <Tooltip
                content="削除"
                placement={isAdjusted ? "left" : "bottom"}
                shortcut={SHORTCUTS.pages.ask.areas.composer.askClearText}
              >
                <Button
                  onPress={handleClearText}
                  aria-label="Clear Text"
                  shape="square"
                >
                  <Delete />
                </Button>
              </Tooltip>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence key="expand-presence" mode="popLayout" initial={false}>
          {(isScrollable || isExpanded) && (
            <motion.div
              key="expand"
              layout="position"
              initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
              animate={{ opacity: 1, scale: 1, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
              transition={TRANSITION}
              className={`self-start ${
                hasFiles
                  ? hasValue
                    ? "col-start-3 row-start-3 justify-self-end"
                    : "col-start-3 row-start-2 justify-self-end"
                  : hasValue
                    ? "col-start-3 row-start-2 justify-self-end"
                    : "col-start-3 row-start-1 justify-self-end"
              }`}
            >
              <Tooltip
                content={isExpanded ? "縮小" : "拡大"}
                placement={isAdjusted ? "left" : "bottom"}
                shortcut={SHORTCUTS.pages.ask.page.askToggleComposer}
              >
                <Button
                  onPress={() => {
                    captureCaretPosition();
                    toggleComposerExpanded();
                  }}
                  aria-label={isExpanded ? "Minimize" : "Maximize"}
                  shape="square"
                >
                  <AnimatePresence mode="popLayout" initial={false}>
                    {isExpanded ? (
                      <motion.div
                        key="maximize"
                        initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                        transition={TRANSITION}
                      >
                        <Minimize2 />
                      </motion.div>
                    ) : (
                      <motion.div
                        key="minimize"
                        initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                        transition={TRANSITION}
                      >
                        <Maximize2 />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Button>
              </Tooltip>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.div
          key="voice-action"
          layout="position"
          transition={TRANSITION}
          className={`${
            isVoiceRecording
              ? hasFiles
                ? hasText
                  ? "col-start-3 row-start-3 justify-self-end"
                  : "col-start-3 row-start-2 justify-self-end"
                : hasText
                  ? "col-start-3 row-start-2"
                  : "col-start-3 row-start-1"
              : hasFiles
                ? isAdjusted || isExpanded
                  ? "col-start-2 row-start-4 justify-self-end"
                  : hasValue
                    ? "col-start-4 row-start-2"
                    : "col-start-3 row-start-2"
                : isAdjusted || isExpanded
                  ? "col-start-2 row-start-3 justify-self-end"
                  : hasValue
                    ? "col-start-4 row-start-1"
                    : "col-start-3 row-start-1"
          }`}
        >
          <Tooltip
            content={isVoiceRecording ? "音声入力を停止" : "マイク"}
            shortcut={
              isVoiceRecording
                ? undefined
                : SHORTCUTS.pages.ask.page.askMicrophone
            }
          >
            <Button
              onPress={toggleVoiceInput}
              isDisabled={isLoading}
              aria-label={isVoiceRecording ? "Stop voice input" : "Mic"}
              shape="square"
              className="bg-back-2"
              color={isVoiceRecording ? "caution" : undefined}
            >
              {isVoiceRecording ? <Square fill="currentColor" /> : <Mic />}
            </Button>
          </Tooltip>
        </motion.div>

        <motion.div
          key="submit-action"
          layout="position"
          transition={TRANSITION}
          className={`${
            isVoiceRecording
              ? hasFiles
                ? hasText
                  ? "col-start-4 row-start-3 justify-self-end"
                  : "col-start-4 row-start-2 justify-self-end"
                : hasText
                  ? "col-start-4 row-start-2"
                  : "col-start-4 row-start-1"
              : hasFiles
                ? isAdjusted || isExpanded
                  ? "col-start-3 row-start-4 justify-self-end"
                  : hasValue
                    ? "col-start-5 row-start-2"
                    : "col-start-4 row-start-2"
                : isAdjusted || isExpanded
                  ? "col-start-3 row-start-3 justify-self-end"
                  : hasValue
                    ? "col-start-5 row-start-1"
                    : "col-start-4 row-start-1"
          }`}
        >
          <Tooltip
            content={
              isLoading
                ? "停止"
                : isVoiceInputActive
                  ? "音声文字起こし中"
                  : hasInput
                    ? "送信"
                    : "会話"
            }
            shortcut={isLoading ? undefined : SHORTCUTS.pages.ask.page.askSend}
          >
            <Button
              isDisabled={(!isLoading && !archiveReady) || isVoiceInputActive}
              type={isLoading ? "button" : "submit"}
              onPress={isLoading ? onStop : undefined}
              aria-label={isLoading ? "Stop" : hasInput ? "Send" : "Converse"}
              shape="square"
              color={isLoading ? "caution" : "primary"}
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {isLoading ? (
                  <motion.div
                    key="stop"
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.5 }}
                    transition={TRANSITION}
                  >
                    <Square className="text-back-1_" fill="currentColor" />
                  </motion.div>
                ) : hasInput ? (
                  <motion.div
                    key="send"
                    initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                    transition={TRANSITION}
                  >
                    <ArrowUp className="text-back-1_" />
                  </motion.div>
                ) : (
                  <motion.div
                    key="converse"
                    initial={{ opacity: 0, scale: 0.5, rotate: -45 }}
                    animate={{ opacity: 1, scale: 1, rotate: 0 }}
                    exit={{ opacity: 0, scale: 0.5, rotate: 45 }}
                    transition={TRANSITION}
                  >
                    <AudioLines className="text-back-1_" />
                  </motion.div>
                )}
              </AnimatePresence>
            </Button>
          </Tooltip>
        </motion.div>
      </motion.form>
    </>
  );
};

Textarea.displayName = "Textarea";
