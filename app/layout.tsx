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
    "Modular glass control panel with stacked boards, pin-able widgets, and live mock system monitors.",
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
