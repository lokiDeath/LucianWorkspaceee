import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as SonnerToaster } from "@/components/ui/sonner";
import { AppProviders } from "@/components/app/providers";
import { ThemeInitializer } from "@/components/devspace/workspace/theme-initializer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LUCIAN WORKSPACE — Personal Economic Operating System",
  description: "Development workspace, live project previews, code converter, trading, economic intelligence, vector studio, chess academy, mindset library, and quick notes — one unified platform.",
  keywords: ["LUCIAN WORKSPACE", "dev workspace", "live preview", "code converter", "trading", "chess", "knowledge"],
  authors: [{ name: "LUCIAN WORKSPACE" }],
  icons: { icon: "/logo.svg" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <ThemeInitializer />
        <AppProviders>
          {children}
        </AppProviders>
        <Toaster />
        <SonnerToaster richColors position="bottom-right" />
      </body>
    </html>
  );
}
