import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Fraunces } from "next/font/google";
import "./globals.css";
import { VyaktiFinProvider } from "@/components/providers/vyaktifin-provider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VyaktiFin: Your money, understood.",
  description:
    "AI-powered hyper-personalized banking for Bharat with explainable recommendations, financial wellness alerts, Suraksha fraud detection, vernacular chat, and DPDP consent controls.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${fraunces.variable} dark`}
      suppressHydrationWarning
    >
      <body className="min-h-[100dvh] bg-background font-sans text-foreground antialiased selection:bg-primary/20 selection:text-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-2 focus:text-xs focus:font-semibold focus:text-background"
        >
          Skip to content
        </a>
        <VyaktiFinProvider>{children}</VyaktiFinProvider>
      </body>
    </html>
  );
}
