"use client";

import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useIsMobile, useOS } from "@/lib/os";
import { useKeyboardShortcuts } from "@/lib/shortcuts";

type DebugInfo = {
  viewport: string;
  screen: string;
  pixelRatio: number;
  online: boolean;
  activeElement: string;
};

const initialDebugInfo: DebugInfo = {
  viewport: "—",
  screen: "—",
  pixelRatio: 1,
  online: true,
  activeElement: "—",
};

export function DebugOverlay() {
  const [isOpen, setIsOpen] = useState(false);
  const [info, setInfo] = useState(initialDebugInfo);
  const pathname = usePathname();
  const os = useOS();
  const isMobile = useIsMobile();
  const { resolvedTheme } = useTheme();

  useKeyboardShortcuts({
    scope: { kind: "global" },
    capture: true,
    handlers: {
      toggleDebugOverlay: () => setIsOpen((open) => !open),
    },
  });

  useEffect(() => {
    const updateInfo = () => {
      const activeElement = document.activeElement;
      const activeElementLabel =
        activeElement instanceof HTMLElement
          ? [
              activeElement.tagName.toLowerCase(),
              activeElement.id ? `#${activeElement.id}` : "",
              typeof activeElement.className === "string" &&
              activeElement.className.trim()
                ? `.${activeElement.className.trim().split(/\s+/).join(".")}`
                : "",
            ].join("")
          : "none";

      setInfo({
        viewport: `${window.innerWidth} × ${window.innerHeight}`,
        screen: `${window.screen.width} × ${window.screen.height}`,
        pixelRatio: window.devicePixelRatio,
        online: navigator.onLine,
        activeElement: activeElementLabel,
      });
    };

    updateInfo();
    window.addEventListener("resize", updateInfo);
    window.addEventListener("online", updateInfo);
    window.addEventListener("offline", updateInfo);
    document.addEventListener("focusin", updateInfo);
    document.addEventListener("focusout", updateInfo);
    window.visualViewport?.addEventListener("resize", updateInfo);

    return () => {
      window.removeEventListener("resize", updateInfo);
      window.removeEventListener("online", updateInfo);
      window.removeEventListener("offline", updateInfo);
      document.removeEventListener("focusin", updateInfo);
      document.removeEventListener("focusout", updateInfo);
      window.visualViewport?.removeEventListener("resize", updateInfo);
    };
  }, []);

  if (!isOpen) return null;

  return (
    <aside
      aria-label="Debug information"
      style={{
        position: "fixed",
        top: "max(0.5rem, env(safe-area-inset-top))",
        right: "max(0.5rem, env(safe-area-inset-right))",
        zIndex: 2147483647,
        width: "min(28rem, calc(100vw - 1rem))",
        maxHeight: "calc(100dvh - 1rem)",
        overflow: "auto",
        padding: "0.75rem 1rem",
        border: "1px solid rgba(255, 255, 255, 0.2)",
        borderRadius: "0.75rem",
        background: "rgba(10, 10, 10, 0.9)",
        color: "#fff",
        boxShadow: "0 0.5rem 2rem rgba(0, 0, 0, 0.35)",
        fontFamily: "ui-monospace, SFMono-Regular, Consolas, monospace",
        fontSize: "0.75rem",
        lineHeight: 1.6,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: "1rem",
          marginBottom: "0.5rem",
          fontWeight: 700,
        }}
      >
        <span>DEBUG</span>
        <span>F2 to close</span>
      </div>
      <dl
        style={{
          display: "grid",
          gridTemplateColumns: "7rem minmax(0, 1fr)",
          gap: "0.2rem 0.75rem",
          margin: 0,
        }}
      >
        <dt>Route</dt>
        <dd style={{ overflowWrap: "anywhere", margin: 0 }}>{pathname}</dd>
        <dt>Viewport</dt>
        <dd style={{ margin: 0 }}>{info.viewport}</dd>
        <dt>Screen</dt>
        <dd style={{ margin: 0 }}>{info.screen}</dd>
        <dt>Pixel ratio</dt>
        <dd style={{ margin: 0 }}>{info.pixelRatio}</dd>
        <dt>OS / device</dt>
        <dd style={{ margin: 0 }}>
          {os} / {isMobile ? "mobile" : "desktop"}
        </dd>
        <dt>Theme</dt>
        <dd style={{ margin: 0 }}>{resolvedTheme ?? "unknown"}</dd>
        <dt>Network</dt>
        <dd style={{ margin: 0 }}>{info.online ? "online" : "offline"}</dd>
        <dt>Focus</dt>
        <dd style={{ overflowWrap: "anywhere", margin: 0 }}>
          {info.activeElement}
        </dd>
      </dl>
    </aside>
  );
}
