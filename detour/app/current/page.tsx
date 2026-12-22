import type { Metadata } from "next";
import { Drifter } from "@/components/Drifter.tsx";

export const metadata: Metadata = { title: "Current" };

export default async function CurrentPage({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  return <Drifter from={typeof from === "string" ? from : undefined} />;
}
