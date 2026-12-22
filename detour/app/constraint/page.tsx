import type { Metadata } from "next";
import { Dealer } from "@/components/Dealer.tsx";

export const metadata: Metadata = { title: "Constraint", description: "Three limits for your brief." };
export default function ConstraintPage() { return <Dealer />; }
