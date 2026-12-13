import { requirePageUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Notification } from "@/models/Notification";
import { NotificationsClient } from "@/components/notifications/notifications-client";

export const metadata = {
  title: "Notifications",
};

export default async function NotificationsPage() {
  const user = await requirePageUser();
  await connectDB();

  const items = await Notification.find({ userId: user.id })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const serialized = items.map((n) => ({
    id: n._id.toString(),
    tripId: n.tripId?.toString(),
    type: n.type,
    title: n.title,
    message: n.message,
    link: n.link,
    read: n.read,
    createdAt: n.createdAt.toISOString(),
  }));

  return <NotificationsClient initialItems={serialized} timezone={user.timezone} />;
}
