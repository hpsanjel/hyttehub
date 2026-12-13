import { requirePageUser } from "@/lib/auth";
import { ProfileSettingsClient } from "@/components/settings/profile-settings-client";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await requirePageUser();
  return <ProfileSettingsClient user={user} />;
}
