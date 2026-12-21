import type { Metadata } from "next";
import { Instrument_Sans, Newsreader, Noto_Naskh_Arabic } from "next/font/google";
import "./globals.css";
import { ConvexClientProvider } from "./ConvexClientProvider";
import { FAQ_EN } from "@/lib/faq";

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
  "Free AI humanizer: turn ChatGPT, Claude or Gemini text into natural, human-sounding writing. Your meaning, names and numbers stay the same. No account needed.";

const title = "The Human Text: Free AI Humanizer for Human-Sounding Text";

// Structured data so search engines know the site's name, what it is and its prices.
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://thehumantext.com/#website",
      url: "https://thehumantext.com",
      name: "The Human Text",
      alternateName: ["TheHumanText", "thehumantext.com", "Human Text"],
      publisher: { "@id": "https://thehumantext.com/#org" },
    },
    {
      "@type": "Organization",
      "@id": "https://thehumantext.com/#org",
      name: "The Human Text",
      legalName: "AAYHtech LLC",
      url: "https://thehumantext.com",
      logo: "https://thehumantext.com/icon.png",
      email: "info@aayhtech.com",
    },
    {
      "@type": "WebApplication",
      name: "The Human Text",
      url: "https://thehumantext.com",
      description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      inLanguage: ["en", "ar"],
      offers: [
        { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
        { "@type": "Offer", name: "3-day trial", price: "1.99", priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro", price: "9.99", priceCurrency: "USD" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ_EN.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL("https://thehumantext.com"),
  title: {
    default: title,
    template: "%s · The Human Text",
  },
  description,
  keywords: [
    "free AI humanizer", "AI humanizer", "humanize AI text", "AI to human text", "make AI text human",
    "make text sound human", "AI text converter", "ChatGPT humanizer", "rewrite AI text", "The Human Text",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "https://thehumantext.com",
    siteName: "The Human Text",
    title,
    description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title,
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
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
        />
        <ConvexClientProvider>{children}</ConvexClientProvider>
      </body>
    </html>
  );
}
