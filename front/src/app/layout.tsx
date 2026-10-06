import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Automated CTI Extraction & Knowledge Graph",
  description: "End-to-end cyber threat intelligence extraction, MITRE ATT&CK mapping, STIX 2.1 normalization, and Neo4j knowledge graph visualization.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body data-theme="default">{children}</body></html>;
}
