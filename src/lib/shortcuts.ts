"use client";

import { useEffect } from "react";
import { type OS, useOS } from "@/lib/os";

export type ShortcutScope =
  | { kind: "global" }
  | { kind: "page"; page: string }
  | { kind: "area"; page: string; area: string };

export type ShortcutDefinition = {
  key: string;
  code?: string;
  primary?: boolean;
  ctrl?: boolean;
  meta?: boolean;
  shift?: boolean;
  alt?: boolean;
  allowInEditable?: boolean;
  preventDefault?: boolean;
};

const KEY_LABELS: Record<string, Partial<Record<OS, string>>> = {
  " ": { mac: "Space", windows: "Space" },
  Backspace: { mac: "Delete", windows: "Backspace" },
  Delete: { mac: "Delete", windows: "Delete" },
  Enter: { mac: "Return", windows: "Enter" },
  Escape: { mac: "Esc", windows: "Esc" },
  ArrowUp: { mac: "↑", windows: "↑" },
  ArrowDown: { mac: "↓", windows: "↓" },
  ArrowLeft: { mac: "←", windows: "←" },
  ArrowRight: { mac: "→", windows: "→" },
  PageUp: { mac: "Page Up", windows: "Page Up" },
  PageDown: { mac: "Page Down", windows: "Page Down" },
};

export const SHORTCUTS = {
  global: {
    toggleDebugOverlay: {
      key: "F2",
      allowInEditable: true,
    },
  },
  pages: {
    ask: {
      page: {
        askAttach: {
          key: "a",
          primary: true,
          shift: true,
          alt: true,
        },
        askPasteFile: {
          key: "v",
          primary: true,
          shift: true,
          alt: true,
          allowInEditable: true,
        },
        askPasteFileMenu: {
          key: "u",
          primary: true,
          shift: true,
          alt: true,
        },
        askClearFiles: {
          key: "x",
          primary: true,
          shift: true,
          alt: true,
          allowInEditable: true,
        },
        askToggleComposer: {
          key: " ",
          primary: true,
          shift: true,
          alt: true,
          allowInEditable: true,
        },
        askMicrophone: {
          key: "m",
          primary: true,
          shift: true,
          alt: true,
          allowInEditable: true,
        },
        askSend: {
          key: "s",
          primary: true,
          shift: true,
          alt: true,
          allowInEditable: true,
        },
        askRemoveAttachment: {
          key: "Backspace",
        },
        askRemoveAttachmentMac: {
          key: "Delete",
        },
      },
      areas: {
        composer: {
          askClearText: {
            key: "Backspace",
            primary: true,
            shift: true,
            alt: true,
            allowInEditable: true,
          },
        },
      },
    },
  },
} satisfies {
  global: Record<string, ShortcutDefinition>;
  pages: Record<
    string,
    {
      page: Record<string, ShortcutDefinition>;
      areas: Record<string, Record<string, ShortcutDefinition>>;
    }
  >;
};

type ShortcutIds<T> = {
  [K in keyof T]: T[K] extends ShortcutDefinition
    ? K
    : T[K] extends Record<string, unknown>
      ? ShortcutIds<T[K]>
      : never;
}[keyof T];

export type ShortcutId = Extract<ShortcutIds<typeof SHORTCUTS>, string>;

type RegisteredShortcut = {
  id: ShortcutId;
  scope: ShortcutScope;
  definition: ShortcutDefinition;
};

const registerShortcuts = (
  definitions: Record<string, ShortcutDefinition>,
  scope: ShortcutScope,
): RegisteredShortcut[] =>
  Object.entries(definitions).map(([id, definition]) => ({
    id: id as ShortcutId,
    scope,
    definition,
  }));

const registeredShortcuts: RegisteredShortcut[] = [
  ...registerShortcuts(SHORTCUTS.global, { kind: "global" }),
  ...Object.entries(SHORTCUTS.pages).flatMap(([page, groups]) => [
    ...registerShortcuts(groups.page, { kind: "page", page }),
    ...Object.entries(groups.areas).flatMap(([area, definitions]) =>
      registerShortcuts(definitions, { kind: "area", page, area }),
    ),
  ]),
];

const matchesScope = (
  shortcutScope: ShortcutScope,
  activeScope: ShortcutScope,
) => {
  if (shortcutScope.kind === "global") return true;
  if (activeScope.kind === "global") return false;
  if (shortcutScope.page !== activeScope.page) return false;
  if (shortcutScope.kind === "page") return true;
  return activeScope.kind === "area" && shortcutScope.area === activeScope.area;
};

export function matchesShortcut(
  event: KeyboardEvent,
  shortcut: ShortcutDefinition,
  os: OS,
) {
  const keyMatches =
    event.key.toLowerCase() === shortcut.key.toLowerCase() ||
    (shortcut.code !== undefined && event.code === shortcut.code);

  if (!keyMatches) return false;

  const primaryKey = shortcut.primary
    ? os === "mac"
      ? "meta"
      : "ctrl"
    : undefined;

  return (
    event.shiftKey === (shortcut.shift ?? false) &&
    event.altKey === (shortcut.alt ?? false) &&
    event.ctrlKey === (shortcut.ctrl ?? primaryKey === "ctrl") &&
    event.metaKey === (shortcut.meta ?? primaryKey === "meta")
  );
}

export function getShortcutKeys(
  shortcut: ShortcutDefinition,
  os: OS,
): string[] {
  const primaryKey = shortcut.primary
    ? os === "mac"
      ? "meta"
      : "ctrl"
    : undefined;
  const ctrl = shortcut.ctrl ?? primaryKey === "ctrl";
  const meta = shortcut.meta ?? primaryKey === "meta";
  const keys: string[] = [];

  if (meta) keys.push(os === "mac" ? "⌘" : "Win");
  if (ctrl) keys.push("Ctrl");
  if (shortcut.shift) keys.push("Shift");
  if (shortcut.alt) keys.push(os === "mac" ? "Option" : "Alt");

  const key =
    KEY_LABELS[shortcut.key]?.[os] ??
    (shortcut.key.length === 1 ? shortcut.key.toUpperCase() : shortcut.key);
  keys.push(key);

  return keys;
}

export type ShortcutHandlers = Partial<
  Record<ShortcutId, (event: KeyboardEvent) => void>
>;

export function useKeyboardShortcuts({
  scope,
  handlers,
  enabled = true,
  target,
  capture = false,
  dependencies = [],
}: {
  scope: ShortcutScope;
  handlers: ShortcutHandlers;
  enabled?: boolean;
  target?: Window | Document | HTMLElement | { current: HTMLElement | null };
  capture?: boolean;
  dependencies?: readonly unknown[];
}) {
  const os = useOS();

  useEffect(() => {
    if (!enabled) return;

    const eventTarget =
      target && "addEventListener" in target ? target : target?.current;
    const resolvedTarget = eventTarget ?? window;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;

      const activeElement = document.activeElement;
      const isEditable =
        activeElement?.tagName === "INPUT" ||
        activeElement?.tagName === "TEXTAREA" ||
        (activeElement instanceof HTMLElement &&
          activeElement.isContentEditable);

      for (const {
        id,
        scope: shortcutScope,
        definition,
      } of registeredShortcuts) {
        if (!matchesScope(shortcutScope, scope)) continue;
        if (isEditable && !definition.allowInEditable) continue;
        if (!matchesShortcut(event, definition, os)) continue;

        const handler = handlers[id];

        if (!handler) continue;
        if (definition.preventDefault !== false) {
          event.preventDefault();
        }

        handler(event);

        return;
      }
    };

    const keyboardListener = handleKeyDown as EventListener;

    resolvedTarget.addEventListener("keydown", keyboardListener, capture);

    return () =>
      resolvedTarget.removeEventListener("keydown", keyboardListener, capture);
  }, [enabled, os, scope, target, capture, handlers, ...dependencies]);
}
