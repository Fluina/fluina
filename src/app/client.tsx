"use client";
import { MotionConfig } from "motion/react";
import { ThemeProvider, useTheme } from "next-themes";
import { useEffect } from "react";
import {
  type EffectPreferenceOverrides,
  PreferencesProvider,
  usePreferences,
} from "@/app/preferences";
import { DebugOverlay } from "@/components/parts/debug-overlay";

export type ClientThemeMode = "system" | "light" | "dark";

function ThemeFaviconSync() {
  const { theme, resolvedTheme } = useTheme();

  useEffect(() => {
    const currentTheme = theme === "system" ? resolvedTheme : theme;
    const faviconHref =
      currentTheme === "light" ? "/favicon/dark.svg" : "/favicon/light.svg";
    const link = document.querySelector<HTMLLinkElement>("link#theme-favicon");

    if (link) {
      link.href = faviconHref;
    }
  }, [theme, resolvedTheme]);

  return null;
}

function MotionPreferences({ children }: { children: React.ReactNode }) {
  const { parallaxEnabled } = usePreferences();

  return (
    <MotionConfig
      key={parallaxEnabled ? "motion-enabled" : "motion-disabled"}
      reducedMotion={parallaxEnabled ? "never" : "always"}
      transition={parallaxEnabled ? undefined : { duration: 0 }}
    >
      {children}
    </MotionConfig>
  );
}

export function ClientProviders({
  children,
  effectPreferences,
  themeMode = "system",
  themeStorageKey = "theme",
}: {
  children?: React.ReactNode;
  effectPreferences?: EffectPreferenceOverrides;
  themeMode?: ClientThemeMode;
  themeStorageKey?: string;
}) {
  const content = (
    <PreferencesProvider overrides={effectPreferences}>
      <MotionPreferences>
        <ThemeFaviconSync />
        {children}
      </MotionPreferences>
    </PreferencesProvider>
  );

  return (
    <ThemeProvider
      attribute="data-theme"
      defaultTheme="system"
      enableSystem
      forcedTheme={themeMode === "system" ? undefined : themeMode}
      storageKey={themeStorageKey}
    >
      {content}
    </ThemeProvider>
  );
}

export default function Client({ children }: { children: React.ReactNode }) {
  return (
    <ClientProviders>
      <DebugOverlay />
      <main className="size-full overflow-clip flex justify-center items-center pt-[env(safe-area-inset-top,1rem)] pb-[env(safe-area-inset-bottom,1rem)] pl-[env(safe-area-inset-left,1rem)] pr-[env(safe-area-inset-right,1rem)]">
        {children}
      </main>
    </ClientProviders>
  );
}
