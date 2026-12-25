import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "StageLeft | Privacy-first schedule rotations",
  description:
    "Resolve presentation time conflicts with minimum-change rotations and private slot negotiation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#F7F5F0] text-[#161614] antialiased selection:bg-[#EFF6FF] selection:text-[#1D4ED8]">
        {children}
      </body>
    </html>
  );
}
