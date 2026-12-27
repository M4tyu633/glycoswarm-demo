import type { Metadata } from "next";
import "./globals.css";
import "./workspace.css";
import { Public_Sans } from "next/font/google";
const sans = Public_Sans({
  subsets: ["latin"],
  variable: "--font-report",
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
    <html lang="en" className={sans.variable}>
      <body>{children}</body>
    </html>
  );
}
