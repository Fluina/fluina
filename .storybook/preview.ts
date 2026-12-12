import type { Preview } from "@storybook/nextjs-vite";
import { createElement } from "react";
import "katex/dist/katex.min.css";
import "../src/app/globals.css";
import "../src/components/designs/scroll.css";
import "../src/components/designs/markdown.css";
import { ClientProviders, type ClientThemeMode } from "../src/app/client";
import { fontVariableClasses } from "../src/app/fonts";
import type {
  EffectPreference,
  EffectPreferenceOverrides,
} from "../src/app/preferences";

if (typeof document !== "undefined") {
  document.documentElement.lang = "ja";
  document.documentElement.classList.add(...fontVariableClasses);
}

const getThemeMode = (value: unknown): ClientThemeMode =>
  value === "light" || value === "dark" ? value : "system";

const getEffectPreference = (value: unknown): EffectPreference =>
  value === "on" ? value : "system";

const preview: Preview = {
  globalTypes: {
    themeMode: {
      name: "Theme",
      description: "Apply the app theme to this story",
      toolbar: {
        icon: "circlehollow",
        items: [
          { value: "system", title: "System" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    transparency: {
      name: "Transparency",
      description: "Control the app transparency effect",
      toolbar: {
        icon: "eye",
        items: [
          { value: "system", title: "System" },
          { value: "on", title: "On" },
        ],
        dynamicTitle: true,
      },
    },
    parallax: {
      name: "Parallax",
      description: "Control the app parallax effect",
      toolbar: {
        icon: "play",
        items: [
          { value: "system", title: "System" },
          { value: "on", title: "On" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    themeMode: "system",
    transparency: "system",
    parallax: "system",
  },
  decorators: [
    (Story, { globals }) => {
      const effectPreferences: EffectPreferenceOverrides = {
        transparency: getEffectPreference(globals.transparency),
        parallax: getEffectPreference(globals.parallax),
      };

      return createElement(
        ClientProviders,
        {
          effectPreferences,
          themeMode: getThemeMode(globals.themeMode),
          themeStorageKey: "storybook-theme",
        },
        createElement(Story),
      );
    },
  ],
  parameters: {
    layout: "fullscreen",
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
};

export default preview;
