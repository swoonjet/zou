import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getRecipe } from "@/lib/db.ts";
import { Collider } from "@/components/Collider.tsx";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getRecipe((await params).id)?.name ?? "Recipe not found" };
}
export default async function RecipePage({ params }: Props) {
  const recipe = getRecipe((await params).id);
  if (!recipe) notFound();
  return <Collider key={recipe.id} recipe={recipe} />;
}
