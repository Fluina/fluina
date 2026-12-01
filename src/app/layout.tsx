import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import "katex/dist/katex.min.css";
import "./globals.css";
import "@/components/designs/scroll.css";
import "@/components/designs/markdown.css";
import Client from "@/app/client";
import { chironGoRoundTC, nunito, zenMaruGothic } from "@/app/fonts";
import Server from "@/app/server";

export const metadata: Metadata = {
  title: "Fluina",
  description: "For All Learners to Manage their Learnings!",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0d0d0d" },
  ],
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ja"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${nunito.variable} ${chironGoRoundTC.variable} ${zenMaruGothic.variable}`}
    >
      <head>
        <Server />
        <link id="theme-favicon" rel="icon" href="/favicon/light.ico" />
        <link
          rel="icon"
          href="/favicon/dark.ico"
          media="(prefers-color-scheme: light)"
        />
        <link
          rel="icon"
          href="/favicon/light.ico"
          media="(prefers-color-scheme: dark)"
        />
        <meta
          name="theme-color"
          content="#f2f2f2"
          media="(prefers-color-scheme: light)"
        />
        <meta
          name="theme-color"
          content="#0d0d0d"
          media="(prefers-color-scheme: dark)"
        />
      </head>
      <body>
        <Client>{children}</Client>
        <Analytics />
        <SpeedInsights />
        <GoogleAnalytics gaId="G-BCZSM2BCKX" />
      </body>
    </html>
  );
}
