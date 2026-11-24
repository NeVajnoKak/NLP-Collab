import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CTI Knowledge System",
  description: "Cyber threat intelligence, geographic analytics and knowledge graph research.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body data-theme="default">{children}</body>
    </html>
  );
}
