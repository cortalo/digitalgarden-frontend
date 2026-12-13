import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "katex/dist/katex.min.css";
import { TopNav } from "@/app/components/top-nav";
import { BottomNav } from "@/app/components/bottom-nav";
import { SiteFooter } from "@/app/components/site-footer";
import { auth } from "@/auth";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "digitalgarden",
  description: "Publish notes from Obsidian and read what others have published.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col pb-16 lg:pb-0">
        <TopNav session={session} />
        {children}
        <SiteFooter />
        <BottomNav session={session} />
      </body>
    </html>
  );
}
