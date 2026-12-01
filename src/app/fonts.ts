import { Chiron_GoRound_TC, Nunito, Zen_Maru_Gothic } from "next/font/google";

export const nunito = Nunito({
  weight: "400",
  display: "swap",
  subsets: ["latin"],
  variable: "--font-nunito",
});

export const chironGoRoundTC = Chiron_GoRound_TC({
  weight: "400",
  display: "swap",
  subsets: ["latin"],
  adjustFontFallback: false,
  variable: "--font-chiron-go-round-tc",
});

export const zenMaruGothic = Zen_Maru_Gothic({
  weight: "400",
  display: "swap",
  subsets: ["latin"],
  variable: "--font-zen-maru-gothic",
});
