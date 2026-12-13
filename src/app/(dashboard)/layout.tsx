import { requirePageUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Notification } from "@/models/Notification";
import { AppShell } from "@/components/layout/app-shell";

export default async function DashboardRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requirePageUser();
  await connectDB();
  const unreadCount = await Notification.countDocuments({
    userId: user.id,
    read: false,
  });

  return (
    <AppShell user={user} initialUnreadCount={unreadCount}>
      {children}
    </AppShell>
  );
}
