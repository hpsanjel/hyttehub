import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "sonner";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#244b3c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  applicationName: "HytteHub",
  title: {
    default: "HytteHub — Collaborative Hytte Trip Planning",
    template: "%s | HytteHub",
  },
  description:
    "Plan Norwegian hytte trips together — shared ideas, polls, meal planning, shopping lists, expenses, and tasks in one calm workspace.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "HytteHub",
  },
  formatDetection: {
    telephone: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <PwaProvider>
          {children}
          <Toaster position="top-right" richColors closeButton />
        </PwaProvider>
      </body>
    </html>
  );
}
