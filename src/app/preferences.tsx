"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { setMotionEnabled } from "@/lib/motion";

const STORAGE_KEY = "fluina-preferences";

export type EffectPreference = "system" | "on" | "off";

export interface EffectPreferences {
  transparency: EffectPreference;
  parallax: EffectPreference;
}

export type EffectPreferenceOverrides = Partial<EffectPreferences>;

type Preferences = EffectPreferences;

interface PreferencesContextValue extends Preferences {
  transparencyEnabled: boolean;
  parallaxEnabled: boolean;
  setTransparency: (value: EffectPreference) => void;
  setParallax: (value: EffectPreference) => void;
}

const defaultPreferences: Preferences = {
  transparency: "system",
  parallax: "system",
};

function readStoredPreferences(): Preferences {
  if (typeof window === "undefined") {
    return defaultPreferences;
  }

  const storedPreferences = localStorage.getItem(STORAGE_KEY);

  if (!storedPreferences) {
    return defaultPreferences;
  }

  try {
    const parsedPreferences = JSON.parse(storedPreferences) as {
      transparency?: unknown;
      parallax?: unknown;
      transparencyEnabled?: unknown;
      parallaxEnabled?: unknown;
    };

    return {
      transparency: normalizePreference(
        parsedPreferences.transparency ?? parsedPreferences.transparencyEnabled,
      ),
      parallax: normalizePreference(
        parsedPreferences.parallax ?? parsedPreferences.parallaxEnabled,
      ),
    };
  } catch {
    localStorage.removeItem(STORAGE_KEY);
    return defaultPreferences;
  }
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function normalizePreference(value: unknown): EffectPreference {
  if (value === "on" || value === "off" || value === "system") {
    return value;
  }

  return typeof value === "boolean" ? (value ? "on" : "off") : "system";
}

export function PreferencesProvider({
  children,
  overrides,
}: {
  children: React.ReactNode;
  overrides?: EffectPreferenceOverrides;
}) {
  const [preferences, setPreferences] = useState(readStoredPreferences);
  const [systemEffects, setSystemEffects] = useState({
    transparency: true,
    parallax: true,
  });
  const [hasLoadedPreferences, setHasLoadedPreferences] = useState(false);

  useEffect(() => {
    const storedPreferences = readStoredPreferences();
    setPreferences(storedPreferences);
    setHasLoadedPreferences(true);
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const transparencyQuery = window.matchMedia(
      "(prefers-reduced-transparency: reduce)",
    );
    const updateSystemEffects = () => {
      setSystemEffects({
        parallax: !motionQuery.matches,
        transparency: !transparencyQuery.matches,
      });
    };

    updateSystemEffects();
    motionQuery.addEventListener("change", updateSystemEffects);
    transparencyQuery.addEventListener("change", updateSystemEffects);

    return () => {
      motionQuery.removeEventListener("change", updateSystemEffects);
      transparencyQuery.removeEventListener("change", updateSystemEffects);
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedPreferences) {
      return;
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  }, [hasLoadedPreferences, preferences]);

  const activePreferences = { ...preferences, ...overrides };
  const transparencyEnabled =
    activePreferences.transparency === "system"
      ? systemEffects.transparency
      : activePreferences.transparency === "on";
  const parallaxEnabled =
    activePreferences.parallax === "system"
      ? systemEffects.parallax
      : activePreferences.parallax === "on";

  useEffect(() => {
    document.documentElement.dataset.transparency = transparencyEnabled
      ? "on"
      : "off";
  }, [transparencyEnabled]);

  setMotionEnabled(parallaxEnabled);

  if (!hasLoadedPreferences) {
    return null;
  }

  const value = {
    ...activePreferences,
    transparencyEnabled,
    parallaxEnabled,
    setTransparency: (transparency: EffectPreference) =>
      setPreferences((current) => ({ ...current, transparency })),
    setParallax: (parallax: EffectPreference) =>
      setPreferences((current) => ({ ...current, parallax })),
  };

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences() {
  const context = useContext(PreferencesContext);

  if (!context) {
    throw new Error("usePreferences must be used within PreferencesProvider");
  }

  return context;
}
