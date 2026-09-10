import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Apex — Control Panel",
  description:
    "Glass control panel for email, Google Cloud, Dropbox, WhatsApp, Hugging Face, news RSS, and Hacker News.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full overflow-hidden bg-[#0a0a1a] font-sans text-white">
        {children}
      </body>
    </html>
  );
}
