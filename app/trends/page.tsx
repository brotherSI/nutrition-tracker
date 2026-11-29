import type { Metadata } from "next";
import Trends from "@/components/Trends";

export const metadata: Metadata = {
  title: "Trends · Siya’s Nutrition Tracker",
  description: "Your calories, protein and macros by week, month and year.",
};

export default function TrendsPage() {
  return <Trends />;
}
