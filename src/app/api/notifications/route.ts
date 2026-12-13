import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { Notification } from "@/models/Notification";

export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const limitParam = Number.parseInt(
    request.nextUrl.searchParams.get("limit") || "25",
    10
  );
  const limit = Math.min(Math.max(limitParam, 1), 100);

  const [notifications, unreadCount] = await Promise.all([
    Notification.find({ userId: user.id })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
    Notification.countDocuments({ userId: user.id, read: false }),
  ]);

  return NextResponse.json({
    unreadCount,
    notifications: notifications.map((n) => ({
      id: n._id.toString(),
      tripId: n.tripId?.toString(),
      type: n.type,
      title: n.title,
      message: n.message,
      link: n.link,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const body = (await request.json()) as {
    notificationId?: string;
    markAll?: boolean;
  };

  if (body.markAll) {
    await Notification.updateMany(
      { userId: user.id, read: false },
      { $set: { read: true, readAt: new Date() } }
    );
    return NextResponse.json({ ok: true });
  }

  if (body.notificationId) {
    await Notification.updateOne(
      { _id: body.notificationId, userId: user.id },
      { $set: { read: true, readAt: new Date() } }
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "No action specified" }, { status: 400 });
}
