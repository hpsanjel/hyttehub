import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { Poll } from "@/models/Poll";
import { TripMember } from "@/models/TripMember";
import { createNotification } from "@/lib/notifications";

/**
 * Optional scheduled job for poll closing reminders.
 * Configure in vercel.json or invoke manually with Authorization: Bearer <CRON_SECRET>.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) {
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  await connectDB();
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const closingSoonPolls = await Poll.find({
    closed: false,
    closesAt: { $gt: now, $lte: in24Hours },
  }).lean();

  let notificationsCreated = 0;

  for (const poll of closingSoonPolls) {
    const members = await TripMember.find({ tripId: poll.tripId })
      .select("userId")
      .lean();
    for (const m of members) {
      await createNotification({
        userId: m.userId.toString(),
        tripId: poll.tripId.toString(),
        type: "poll_closing",
        title: "Poll Closing Soon",
        message: `"${poll.title}" closes within 24 hours.`,
        link: `/trips/${poll.tripId.toString()}/polls`,
        dedupeKey: `poll_closing:${poll._id.toString()}`,
      });
      notificationsCreated++;
    }
  }

  return NextResponse.json({
    ok: true,
    pollsChecked: closingSoonPolls.length,
    notificationsCreated,
  });
}
