import type { Metadata } from "next";
import ProfileGoals from "@/components/ProfileGoals";
import { isFirstUser } from "@/lib/db";
import { requireUser } from "@/lib/require-user";

export const metadata: Metadata = {
  title: "Profile & goals · Nutrition Tracker",
  description: "Your body stats and goal, and the daily calorie, macro and water targets worked out from them.",
};

export default async function ProfilePage() {
  const user = await requireUser("/profile");
  return <ProfileGoals userId={user.id} email={user.email} ownsLegacyProfile={await isFirstUser(user.id)} />;
}
