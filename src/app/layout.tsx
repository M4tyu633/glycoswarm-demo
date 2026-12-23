import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";

const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-plex-ui",
  display: "swap",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-plex-data",
  display: "swap",
});

export const metadata: Metadata = {
  title: "GlycoSwarm · Interactive research demo",
  description:
    "Explore a sample case on a 3D map. Trace four specialists’ inputs and see what happens when one goes offline.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
