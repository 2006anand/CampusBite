import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";

export const metadata: Metadata = {
  title: {
    default: "CampusBite — Tap. Order. Eat.",
    template: "%s | CampusBite",
  },
  description:
    "Skip the queue. Explore your favourite campus canteen meals, order online, pay digitally, and pick them up fresh.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-white text-[#242424]">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}
