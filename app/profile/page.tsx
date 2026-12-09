import type { Metadata } from "next";
import ProfileGoals from "@/components/ProfileGoals";

export const metadata: Metadata = {
  title: "Profile & goals · Nutrition Tracker",
  description: "Your body stats and goal, and the daily calorie, macro and water targets worked out from them.",
};

export default function ProfilePage() {
  return <ProfileGoals />;
}
