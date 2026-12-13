import { type NotificationType } from "@/constants";
import { connectDB } from "./mongodb";
import { Notification } from "@/models/Notification";
import { TripMember } from "@/models/TripMember";
import { User } from "@/models/User";
import { sendActivityNotificationEmail } from "./email";

export interface CreateNotificationInput {
  userId: string;
  tripId?: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  dedupeKey?: string;
  sendEmailIfPreferred?: boolean;
}

function shouldSendEmailForType(
  prefs:
    | {
        emailInvitations?: boolean;
        emailTaskAssignments?: boolean;
        emailMentions?: boolean;
        emailAnnouncements?: boolean;
      }
    | undefined,
  type: NotificationType
): boolean {
  if (!prefs) return false;
  switch (type) {
    case "trip_invite":
      return prefs.emailInvitations !== false;
    case "task_assigned":
      return prefs.emailTaskAssignments !== false;
    case "mention":
      return prefs.emailMentions !== false;
    case "trip_announcement":
      return prefs.emailAnnouncements !== false;
    default:
      return false;
  }
}

/**
 * Persists an in-app notification first, then optionally attempts SMTP email delivery.
 * SMTP failures are safely recorded on the notification and never abort the operation.
 */
export async function createNotification(
  input: CreateNotificationInput
): Promise<void> {
  await connectDB();

  if (input.dedupeKey) {
    const existing = await Notification.findOne({
      userId: input.userId,
      dedupeKey: input.dedupeKey,
    })
      .select("_id")
      .lean();
    if (existing) return;
  }

  const user = await User.findById(input.userId)
    .select("name email notificationPreferences")
    .lean();
  if (!user) return;

  const notification = await Notification.create({
    userId: input.userId,
    tripId: input.tripId || undefined,
    actorId: input.actorId || undefined,
    type: input.type,
    title: input.title,
    message: input.message,
    link: input.link,
    dedupeKey: input.dedupeKey,
    read: false,
    emailSent: false,
  });

  if (
    input.sendEmailIfPreferred &&
    shouldSendEmailForType(user.notificationPreferences, input.type)
  ) {
    const result = await sendActivityNotificationEmail({
      to: user.email,
      recipientName: user.name,
      title: input.title,
      message: input.message,
      link: input.link,
    });

    await Notification.updateOne(
      { _id: notification._id },
      {
        $set: {
          emailSent: result.delivered,
          emailError: result.error,
        },
      }
    );
  }
}

export async function notifyTripMembers(params: {
  tripId: string;
  actorId: string;
  type: NotificationType;
  title: string;
  message: string;
  link: string;
  excludeActor?: boolean;
  sendEmailIfPreferred?: boolean;
}): Promise<void> {
  await connectDB();
  const members = await TripMember.find({ tripId: params.tripId })
    .select("userId")
    .lean();

  const targets = members
    .map((m) => m.userId.toString())
    .filter((id) => (params.excludeActor !== false ? id !== params.actorId : true));

  await Promise.all(
    targets.map((userId) =>
      createNotification({
        userId,
        tripId: params.tripId,
        actorId: params.actorId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link,
        sendEmailIfPreferred: params.sendEmailIfPreferred,
      })
    )
  );
}
