import type { Metadata } from "next";
import { Instrument_Sans, Newsreader, Noto_Naskh_Arabic } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "./ConvexClientProvider";

const instrument = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-newsreader",
  subsets: ["latin"],
  style: ["normal", "italic"],
});

const naskh = Noto_Naskh_Arabic({
  variable: "--font-naskh",
  subsets: ["arabic"],
});

const description =
  "AI humanizer that rewrites ChatGPT, Claude and Gemini drafts into natural, human-sounding writing. Your meaning, facts, names and numbers stay the same, and every changed word is highlighted. Try it free.";

export const metadata: Metadata = {
  metadataBase: new URL("https://thehumantext.com"),
  title: {
    default: "The Human Text: AI humanizer that makes AI text sound human",
    template: "%s · The Human Text",
  },
  description,
  keywords: ["AI humanizer", "humanize AI text", "AI to human text", "make AI text sound human", "rewrite ChatGPT text", "undetectable AI writing"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://thehumantext.com",
    siteName: "The Human Text",
    title: "The Human Text: make AI drafts read like a person wrote them",
    description,
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: "The Human Text: make AI drafts read like a person wrote them",
    description,
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${instrument.variable} ${newsreader.variable} ${naskh.variable}`}>
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
