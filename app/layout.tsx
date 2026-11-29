import "@fontsource-variable/gabarito/wght.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Copyloom: marketing copy in your brand's voice",
  description: "A demo SaaS: describe a product and get product descriptions, ad headlines, emails and posts in your brand's voice.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
