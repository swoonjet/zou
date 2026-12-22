import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTrail } from "@/lib/db.ts";
import { Drifter } from "@/components/Drifter.tsx";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getTrail((await params).id)?.name ?? "Trail not found" };
}
export default async function TrailPage({ params }: Props) {
  const trail = getTrail((await params).id);
  if (!trail) notFound();
  return <Drifter key={trail.id} trail={trail} />;
}
