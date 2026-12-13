import NutritionTracker from "@/components/NutritionTracker";
import { requireUser } from "@/lib/require-user";

export default async function Home() {
  await requireUser("/");
  return <NutritionTracker />;
}
