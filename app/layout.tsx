import "@fontsource-variable/gabarito/wght.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Copyloom: writing tools for small businesses",
  description: "A demo SaaS with four AI writing tools: marketing copy, proposals, job adverts and meeting notes, in your brand's voice.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
