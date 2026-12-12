import localFont from "next/font/local";

export const dinish = localFont({
  src: "./fonts/DINish[slnt,wdth,wght].woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-dinish",
});

export const resourceHanRoundedCN = localFont({
  src: "./fonts/ResourceHanRoundedCN-VF.woff2",
  weight: "100 900",
  display: "swap",
  preload: false,
  variable: "--font-resource-han-rounded-cn",
});

export const resourceHanRoundedTW = localFont({
  src: "./fonts/ResourceHanRoundedTW-VF.woff2",
  weight: "100 900",
  display: "swap",
  preload: false,
  variable: "--font-resource-han-rounded-tw",
});

export const resourceHanRoundedHK = localFont({
  src: "./fonts/ResourceHanRoundedHK-VF.woff2",
  weight: "100 900",
  display: "swap",
  preload: false,
  variable: "--font-resource-han-rounded-hk",
});

export const resourceHanRoundedJP = localFont({
  src: "./fonts/ResourceHanRoundedJP-VF.woff2",
  weight: "100 900",
  display: "swap",
  preload: false,
  variable: "--font-resource-han-rounded-jp",
});

export const resourceHanRoundedKR = localFont({
  src: "./fonts/ResourceHanRoundedKR-VF.woff2",
  weight: "100 900",
  display: "swap",
  preload: false,
  variable: "--font-resource-han-rounded-kr",
});

export const fontVariableClasses = [
  dinish.variable,
  resourceHanRoundedCN.variable,
  resourceHanRoundedTW.variable,
  resourceHanRoundedHK.variable,
  resourceHanRoundedJP.variable,
  resourceHanRoundedKR.variable,
];
