import type { Metadata } from "next";
import Trends from "@/components/Trends";
import { requireUser } from "@/lib/require-user";

export const metadata: Metadata = {
  title: "Trends · Nutrition Tracker",
  description: "Your calories, protein and macros by week, month and year.",
};

export default async function TrendsPage() {
  await requireUser("/trends");
  return <Trends />;
}
