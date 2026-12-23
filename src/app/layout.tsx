import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CallGuard Live | Real-Time AI Voice-Scam Shield",
  description:
    "Real-time AI voice-scam and Digital Arrest behavioral detection engine powered by Next.js and Gemini.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body
        className="antialiased bg-[#060a12] text-slate-100"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
