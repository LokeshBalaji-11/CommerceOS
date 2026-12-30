import type { Metadata } from "next";
import { Space_Grotesk, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "CommerceOS — Multi-Agent AI E-Commerce Control Plane",
  description:
    "Five specialized AI agents coordinating a live storefront through shared state, an event bus, and Sentinel Profit Guard enforcement.",
  openGraph: {
    title: "CommerceOS — Multi-Agent AI Control Plane",
    description:
      "Dual-world luxury storefront and real-time multi-agent orchestration cockpit by Team Irregulars.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${inter.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#07080C] text-white selection:bg-[#7C9CFF]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
