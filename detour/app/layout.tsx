import type { Metadata, Viewport } from "next";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";
import { Pins } from "@/components/Pins.tsx";

export const metadata: Metadata = { title: "Collision", description: "Combine two things. Look at what sits between them." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#d9dcdb" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Pins />{children}</body></html>;
}
