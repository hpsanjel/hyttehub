import crypto from "crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import { generateSecureToken, hashToken } from "@/lib/auth";
import {
  AuthorizationError,
  canArchiveOrDeleteTrip,
  canManageMembers,
  requireTripAccess,
} from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { sendInvitationEmail } from "@/lib/email";
import { createNotification } from "@/lib/notifications";
import { parseDateOnly } from "@/lib/utils/dates";
import { parseToMinorUnits } from "@/lib/utils/money";
import {
  inviteMemberSchema,
  shareInviteConfigSchema,
  tripCreateSchema,
  tripUpdateSchema,
  updateMemberRoleSchema,
} from "@/lib/validations/trip";
import { Trip } from "@/models/Trip";
import { TripMember } from "@/models/TripMember";
import { Invitation } from "@/models/Invitation";
import { User } from "@/models/User";
import { Idea } from "@/models/Idea";
import { Poll } from "@/models/Poll";
import { PollVote } from "@/models/PollVote";
import { Discussion } from "@/models/Discussion";
import { Comment } from "@/models/Comment";
import { Reaction } from "@/models/Reaction";
import { Meal } from "@/models/Meal";
import { Recipe } from "@/models/Recipe";
import { ShoppingItem } from "@/models/ShoppingItem";
import { Expense } from "@/models/Expense";
import { ExpenseSplit } from "@/models/ExpenseSplit";
import { Settlement } from "@/models/Settlement";
import { Task } from "@/models/Task";
import { FileModel } from "@/models/File";
import { Notification } from "@/models/Notification";
import { ActivityLog } from "@/models/ActivityLog";
import type { TripRole } from "@/constants";

function getAppBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.AUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
}

function generateShareCode() {
  return crypto.randomBytes(16).toString("base64url");
}

export async function listUserTrips(userId: string) {
  await connectDB();
  const memberships = await TripMember.find({ userId }).lean();
  if (memberships.length === 0) return [];

  const roleByTrip = new Map<string, TripRole>();
  const tripIds = memberships.map((m) => {
    roleByTrip.set(m.tripId.toString(), m.role);
    return m.tripId;
  });

  const trips = await Trip.find({ _id: { $in: tripIds } })
    .sort({ startDate: 1, createdAt: -1 })
    .lean();

  const memberCounts = await TripMember.aggregate<{ _id: mongoose.Types.ObjectId; count: number }>([
    { $match: { tripId: { $in: tripIds } } },
    { $group: { _id: "$tripId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(memberCounts.map((c) => [c._id.toString(), c.count]));

  return trips.map((t) => ({
    id: t._id.toString(),
    name: t.name,
    destination: t.destination,
    description: t.description,
    startDate: t.startDate.toISOString(),
    endDate: t.endDate.toISOString(),
    location: t.location,
    address: t.address,
    coverImageUrl: t.coverImageUrl,
    estimatedBudgetMinor: t.estimatedBudgetMinor,
    currency: t.currency,
    status: t.status,
    role: roleByTrip.get(t._id.toString()) ?? "member",
    memberCount: countMap.get(t._id.toString()) ?? 1,
    createdAt: t.createdAt.toISOString(),
  }));
}

export async function createTrip(
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const parsed = tripCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid trip details");
  }

  const data = parsed.data;
  const estimatedBudgetMinor = parseToMinorUnits(data.estimatedBudget || "0");
  if (estimatedBudgetMinor < 0) {
    throw new Error("Estimated budget cannot be negative");
  }

  await connectDB();
  const trip = await Trip.create({
    name: data.name,
    destination: data.destination,
    description: data.description,
    startDate: parseDateOnly(data.startDate),
    endDate: parseDateOnly(data.endDate),
    location: data.location,
    address: data.address,
    coverImageUrl: data.coverImageUrl || undefined,
    coverImagePublicId: data.coverImagePublicId || undefined,
    ownerId: userId,
    estimatedBudgetMinor,
    currency: data.currency,
    status: "planning",
  });

  await TripMember.create({
    tripId: trip._id,
    userId,
    role: "owner",
    joinedAt: new Date(),
  });

  await recordAuditLog({
    tripId: trip._id.toString(),
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "trip_created",
    entityType: "trip",
    entityId: trip._id.toString(),
    description: `${userName} created trip "${trip.name}"`,
    newValues: {
      name: trip.name,
      destination: trip.destination,
      currency: trip.currency,
      estimatedBudgetMinor,
    },
  });

  return { id: trip._id.toString(), name: trip.name };
}

export async function updateTrip(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const { trip } = await requireTripAccess(tripId, userId, "admin");
  const parsed = tripUpdateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid trip update");
  }

  const data = parsed.data;
  const estimatedBudgetMinor = parseToMinorUnits(data.estimatedBudget || "0");
  if (estimatedBudgetMinor < 0) {
    throw new Error("Estimated budget cannot be negative");
  }

  const previousValues = {
    name: trip.name,
    destination: trip.destination,
    status: trip.status,
    currency: trip.currency,
    estimatedBudgetMinor: trip.estimatedBudgetMinor,
  };

  trip.name = data.name;
  trip.destination = data.destination;
  trip.description = data.description;
  trip.startDate = parseDateOnly(data.startDate);
  trip.endDate = parseDateOnly(data.endDate);
  trip.location = data.location;
  trip.address = data.address;
  trip.estimatedBudgetMinor = estimatedBudgetMinor;
  trip.currency = data.currency;
  trip.status = data.status;
  if (data.status === "archived" && !trip.archivedAt) {
    trip.archivedAt = new Date();
  }
  if (data.coverImageUrl !== undefined) {
    trip.coverImageUrl = data.coverImageUrl || undefined;
  }
  if (data.coverImagePublicId !== undefined) {
    trip.coverImagePublicId = data.coverImagePublicId || undefined;
  }

  await trip.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "trip_updated",
    entityType: "trip",
    entityId: tripId,
    description: `${userName} updated trip settings`,
    previousValues,
    newValues: {
      name: trip.name,
      destination: trip.destination,
      status: trip.status,
      currency: trip.currency,
      estimatedBudgetMinor: trip.estimatedBudgetMinor,
    },
  });

  return { ok: true };
}

export async function archiveTrip(tripId: string, userId: string, userName: string) {
  const { trip, role } = await requireTripAccess(tripId, userId, "owner");
  if (!canArchiveOrDeleteTrip(role)) {
    throw new AuthorizationError("Only the trip owner can archive a trip", 403);
  }

  const previousStatus = trip.status;
  trip.status = "archived";
  trip.archivedAt = new Date();
  await trip.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "trip_archived",
    entityType: "trip",
    entityId: tripId,
    description: `${userName} archived trip "${trip.name}"`,
    previousValues: { status: previousStatus },
    newValues: { status: "archived" },
  });

  return { ok: true };
}

export async function deleteTrip(tripId: string, userId: string, userName: string) {
  const { trip, role } = await requireTripAccess(tripId, userId, "owner");
  if (!canArchiveOrDeleteTrip(role)) {
    throw new AuthorizationError("Only the trip owner can delete a trip", 403);
  }

  const tripName = trip.name;
  await Promise.all([
    TripMember.deleteMany({ tripId }),
    Invitation.deleteMany({ tripId }),
    Idea.deleteMany({ tripId }),
    Poll.deleteMany({ tripId }),
    PollVote.deleteMany({ tripId }),
    Discussion.deleteMany({ tripId }),
    Comment.deleteMany({ tripId }),
    Reaction.deleteMany({ tripId }),
    Meal.deleteMany({ tripId }),
    Recipe.deleteMany({ tripId }),
    ShoppingItem.deleteMany({ tripId }),
    Expense.deleteMany({ tripId }),
    ExpenseSplit.deleteMany({ tripId }),
    Settlement.deleteMany({ tripId }),
    Task.deleteMany({ tripId }),
    FileModel.deleteMany({ tripId }),
    Notification.deleteMany({ tripId }),
    ActivityLog.deleteMany({ tripId }),
    Trip.deleteOne({ _id: tripId }),
  ]);

  await recordAuditLog({
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "trip_deleted",
    entityType: "trip",
    entityId: tripId,
    description: `${userName} permanently deleted trip "${tripName}"`,
  });

  return { ok: true };
}

export async function inviteMember(
  tripId: string,
  actorId: string,
  actorName: string,
  rawInput: unknown
) {
  const { trip, role } = await requireTripAccess(tripId, actorId, "admin");
  if (!canManageMembers(role)) {
    throw new AuthorizationError("Insufficient permissions to invite members", 403);
  }

  const parsed = inviteMemberSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid invitation input");
  }

  const { email, role: targetRole } = parsed.data;

  // Owner restriction: admins cannot invite owners or other admins
  if (role !== "owner" && (targetRole === "owner" || targetRole === "admin")) {
    throw new AuthorizationError(
      "Only the trip owner can invite admins or co-owners",
      403
    );
  }

  const existingUser = await User.findOne({ email }).select("_id name email").lean();
  if (existingUser) {
    const existingMember = await TripMember.findOne({
      tripId,
      userId: existingUser._id,
    }).lean();
    if (existingMember) {
      throw new Error("This user is already a member of the trip");
    }
  }

  const rawToken = generateSecureToken(24);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Revoke previous pending invites to same email for same trip
  await Invitation.updateMany(
    { tripId, email, status: "pending" },
    { $set: { status: "revoked" } }
  );

  const invitation = await Invitation.create({
    tripId,
    email,
    role: targetRole,
    tokenHash,
    invitedBy: actorId,
    status: "pending",
    expiresAt,
  });

  const inviteUrl = `${getAppBaseUrl()}/invite/${rawToken}`;

  await sendInvitationEmail({
    to: email,
    tripName: trip.name,
    inviterName: actorName,
    role: targetRole,
    token: rawToken,
  });

  if (existingUser) {
    await createNotification({
      userId: existingUser._id.toString(),
      tripId,
      actorId,
      type: "trip_invite",
      title: `Invited to ${trip.name}`,
      message: `${actorName} invited you to join ${trip.name} as ${targetRole}.`,
      link: `/invite/${rawToken}`,
      dedupeKey: `invite:${invitation._id.toString()}`,
      sendEmailIfPreferred: false, // Invitation email already sent above
    });
  }

  await recordAuditLog({
    tripId,
    actorId,
    actorNameSnapshot: actorName,
    actionType: "invitation_created",
    entityType: "invitation",
    entityId: invitation._id.toString(),
    description: `${actorName} invited ${email} as ${targetRole}`,
    metadata: { email, role: targetRole },
  });

  return {
    invitationId: invitation._id.toString(),
    inviteUrl,
    email,
    role: targetRole,
  };
}

export async function acceptInvitation(
  rawToken: string,
  userId: string,
  userName: string,
  userEmail: string
) {
  await connectDB();
  const tokenHash = hashToken(rawToken.trim());
  const invite = await Invitation.findOne({ tokenHash });

  if (!invite) {
    throw new Error("Invitation not found");
  }
  if (invite.status !== "pending") {
    throw new Error(`This invitation has already been ${invite.status}`);
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    invite.status = "expired";
    await invite.save();
    throw new Error("This invitation has expired");
  }
  if (invite.email.toLowerCase() !== userEmail.toLowerCase()) {
    throw new AuthorizationError(
      `This invitation was sent to ${invite.email}. Please sign in with that email address.`,
      403
    );
  }

  const trip = await Trip.findById(invite.tripId).select("name").lean();
  if (!trip) {
    throw new Error("The associated trip no longer exists");
  }

  await TripMember.updateOne(
    { tripId: invite.tripId, userId },
    {
      $setOnInsert: {
        tripId: invite.tripId,
        userId,
        role: invite.role,
        invitedBy: invite.invitedBy,
        joinedAt: new Date(),
      },
    },
    { upsert: true }
  );

  invite.status = "accepted";
  invite.acceptedBy = new mongoose.Types.ObjectId(userId);
  invite.acceptedAt = new Date();
  await invite.save();

  await recordAuditLog({
    tripId: invite.tripId.toString(),
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "member_joined",
    entityType: "trip_member",
    entityId: userId,
    description: `${userName} accepted invitation and joined "${trip.name}"`,
    metadata: { role: invite.role },
  });

  return { tripId: invite.tripId.toString(), tripName: trip.name };
}

export async function configureTripShareInvite(
  tripId: string,
  actorId: string,
  actorName: string,
  rawInput: unknown
) {
  const { trip, role } = await requireTripAccess(tripId, actorId, "admin");
  if (!canManageMembers(role)) {
    throw new AuthorizationError("Insufficient permissions to manage invite links", 403);
  }
  if (trip.status === "archived") {
    throw new Error("Cannot enable invite links on an archived trip");
  }

  const parsed = shareInviteConfigSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid share link settings");
  }

  const { enabled, role: targetRole, regenerate } = parsed.data;
  if (typeof enabled === "boolean") {
    trip.shareInviteEnabled = enabled;
  }
  if (targetRole) {
    trip.shareInviteRole = targetRole;
  }
  if (regenerate || (trip.shareInviteEnabled && !trip.shareInviteCode)) {
    trip.shareInviteCode = generateShareCode();
  }

  await trip.save();

  const shareRole = trip.shareInviteRole || "member";
  const shareUrl = trip.shareInviteCode
    ? `${getAppBaseUrl()}/join/${trip.shareInviteCode}`
    : null;

  await recordAuditLog({
    tripId,
    actorId,
    actorNameSnapshot: actorName,
    actionType: "share_invite_updated",
    entityType: "trip",
    entityId: tripId,
    description: trip.shareInviteEnabled
      ? `${actorName} ${regenerate ? "regenerated" : "enabled"} public share invite link (${shareRole})`
      : `${actorName} disabled public share invite link`,
    metadata: {
      enabled: Boolean(trip.shareInviteEnabled),
      role: shareRole,
    },
  });

  return {
    enabled: Boolean(trip.shareInviteEnabled),
    code: trip.shareInviteCode || null,
    role: shareRole,
    shareUrl,
  };
}

export async function getShareInviteDetails(rawCode: string) {
  const code = rawCode.trim();
  if (!code) return null;

  await connectDB();
  const trip = await Trip.findOne({
    shareInviteCode: code,
    shareInviteEnabled: true,
    status: { $ne: "archived" },
  })
    .select("name destination startDate endDate shareInviteRole")
    .lean();

  if (!trip) return null;

  const memberCount = await TripMember.countDocuments({ tripId: trip._id });

  return {
    tripId: trip._id.toString(),
    tripName: trip.name,
    destination: trip.destination,
    startDate: trip.startDate.toISOString(),
    endDate: trip.endDate.toISOString(),
    role: (trip.shareInviteRole || "member") as "member" | "viewer",
    memberCount,
  };
}

export async function joinTripByShareCode(
  rawCode: string,
  userId: string,
  userName: string
) {
  const code = rawCode.trim();
  if (!code) {
    throw new Error("Invalid invite link");
  }

  await connectDB();
  const trip = await Trip.findOne({
    shareInviteCode: code,
    shareInviteEnabled: true,
  }).select("name status shareInviteRole ownerId");

  if (!trip) {
    throw new Error("This invite link is invalid or has been turned off");
  }
  if (trip.status === "archived") {
    throw new Error("This trip has been archived and is no longer accepting new members");
  }

  const existingMember = await TripMember.findOne({
    tripId: trip._id,
    userId,
  }).lean();

  if (existingMember) {
    return {
      tripId: trip._id.toString(),
      tripName: trip.name,
      alreadyMember: true,
    };
  }

  const assignedRole = trip.shareInviteRole || "member";
  await TripMember.create({
    tripId: trip._id,
    userId,
    role: assignedRole,
    invitedBy: trip.ownerId,
    joinedAt: new Date(),
  });

  await recordAuditLog({
    tripId: trip._id.toString(),
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "member_joined",
    entityType: "trip_member",
    entityId: userId,
    description: `${userName} joined "${trip.name}" via shareable invite link`,
    metadata: { role: assignedRole, via: "share_link" },
  });

  return {
    tripId: trip._id.toString(),
    tripName: trip.name,
    alreadyMember: false,
  };
}

export async function revokeInvitation(
  tripId: string,
  invitationId: string,
  actorId: string,
  actorName: string
) {
  await requireTripAccess(tripId, actorId, "admin");
  const invite = await Invitation.findOne({ _id: invitationId, tripId });
  if (!invite) {
    throw new Error("Invitation not found");
  }
  invite.status = "revoked";
  await invite.save();

  await recordAuditLog({
    tripId,
    actorId,
    actorNameSnapshot: actorName,
    actionType: "invitation_revoked",
    entityType: "invitation",
    entityId: invitationId,
    description: `${actorName} revoked invitation for ${invite.email}`,
  });

  return { ok: true };
}

export async function updateMemberRole(
  tripId: string,
  actorId: string,
  actorName: string,
  rawInput: unknown
) {
  const { trip, role: actorRole } = await requireTripAccess(tripId, actorId, "admin");
  const parsed = updateMemberRoleSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error("Invalid member role payload");
  }

  const { memberUserId, role: nextRole } = parsed.data;
  const targetMember = await TripMember.findOne({ tripId, userId: memberUserId });
  if (!targetMember) {
    throw new Error("Member not found in this trip");
  }

  if (targetMember.role === "owner" && actorRole !== "owner") {
    throw new AuthorizationError("Only the owner can modify the owner role", 403);
  }
  if (actorRole !== "owner" && (nextRole === "owner" || nextRole === "admin")) {
    throw new AuthorizationError(
      "Only the trip owner can assign owner or admin roles",
      403
    );
  }
  if (targetMember.role === "owner" && nextRole !== "owner") {
    const ownerCount = await TripMember.countDocuments({ tripId, role: "owner" });
    if (ownerCount <= 1) {
      throw new Error("A trip must have at least one owner");
    }
  }

  const prevRole = targetMember.role;
  targetMember.role = nextRole;
  await targetMember.save();

  if (nextRole === "owner") {
    trip.ownerId = targetMember.userId;
    await trip.save();
  }

  await recordAuditLog({
    tripId,
    actorId,
    actorNameSnapshot: actorName,
    actionType: "member_role_updated",
    entityType: "trip_member",
    entityId: memberUserId,
    description: `${actorName} changed member role from ${prevRole} to ${nextRole}`,
    previousValues: { role: prevRole },
    newValues: { role: nextRole },
  });

  return { ok: true };
}

export async function removeMember(
  tripId: string,
  actorId: string,
  actorName: string,
  memberUserId: string
) {
  const isSelf = actorId === memberUserId;
  const { role: actorRole } = await requireTripAccess(
    tripId,
    actorId,
    isSelf ? "viewer" : "admin"
  );

  const target = await TripMember.findOne({ tripId, userId: memberUserId });
  if (!target) {
    throw new Error("Member not found");
  }

  if (target.role === "owner") {
    throw new Error("The trip owner cannot be removed. Transfer ownership first.");
  }

  if (!isSelf && actorRole !== "owner" && target.role === "admin") {
    throw new AuthorizationError("Only the trip owner can remove an admin", 403);
  }

  const targetUser = await User.findById(memberUserId).select("name").lean();
  await TripMember.deleteOne({ _id: target._id });

  await recordAuditLog({
    tripId,
    actorId,
    actorNameSnapshot: actorName,
    actionType: "member_removed",
    entityType: "trip_member",
    entityId: memberUserId,
    description: isSelf
      ? `${actorName} left the trip`
      : `${actorName} removed ${targetUser?.name || "member"} from the trip`,
  });

  return { ok: true };
}

export async function getTripMembers(tripId: string, userId: string) {
  const { trip, role } = await requireTripAccess(tripId, userId, "viewer");
  const members = await TripMember.find({ tripId })
    .populate("userId", "name email avatarUrl")
    .sort({ joinedAt: 1 })
    .lean();

  const invitations = await Invitation.find({ tripId, status: "pending" })
    .sort({ createdAt: -1 })
    .lean();

  const shareInvite = canManageMembers(role)
    ? {
        enabled: Boolean(trip.shareInviteEnabled),
        code: trip.shareInviteCode || null,
        role: (trip.shareInviteRole || "member") as "member" | "viewer",
        shareUrl: trip.shareInviteCode
          ? `${getAppBaseUrl()}/join/${trip.shareInviteCode}`
          : null,
      }
    : null;

  return {
    shareInvite,
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        email: string;
        avatarUrl?: string;
      };
      return {
        id: m._id.toString(),
        userId: u._id.toString(),
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl,
        role: m.role,
        joinedAt: m.joinedAt.toISOString(),
      };
    }),
    invitations: invitations.map((inv) => ({
      id: inv._id.toString(),
      email: inv.email,
      role: inv.role,
      status: inv.status,
      expiresAt: inv.expiresAt.toISOString(),
      createdAt: inv.createdAt.toISOString(),
    })),
  };
}

export async function getTripOverviewData(tripId: string, userId: string) {
  const { trip, role } = await requireTripAccess(tripId, userId, "viewer");

  const [
    members,
    recentLogs,
    openPolls,
    upcomingTasks,
    shoppingItems,
    meals,
    expenses,
    ideasCount,
  ] = await Promise.all([
    TripMember.find({ tripId })
      .populate("userId", "name email avatarUrl")
      .lean(),
    ActivityLog.find({ tripId }).sort({ createdAt: -1 }).limit(10).lean(),
    Poll.find({ tripId, closed: false }).sort({ closesAt: 1, createdAt: -1 }).limit(5).lean(),
    Task.find({
      tripId,
      isPackingItem: false,
      status: { $in: ["todo", "in_progress"] },
    })
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(6)
      .lean(),
    ShoppingItem.find({ tripId }).select("status estimatedPriceMinor actualPriceMinor").lean(),
    Meal.find({ tripId }).select("name date mealType status estimatedCostMinor").sort({ date: 1 }).lean(),
    Expense.find({ tripId }).select("amountMinor currency expenseScope").lean(),
    Idea.countDocuments({ tripId }),
  ]);

  const totalSpentMinor = expenses
    .filter((e) => e.currency === trip.currency && e.expenseScope !== "personal")
    .reduce((acc, e) => acc + e.amountMinor, 0);

  const mealEstimateMinor = meals.reduce((acc, m) => acc + m.estimatedCostMinor, 0);
  const purchasedShoppingCount = shoppingItems.filter((i) => i.status === "purchased").length;
  const totalShoppingCount = shoppingItems.length;

  return {
    trip: {
      id: trip._id.toString(),
      name: trip.name,
      destination: trip.destination,
      description: trip.description,
      startDate: trip.startDate.toISOString(),
      endDate: trip.endDate.toISOString(),
      location: trip.location,
      address: trip.address,
      coverImageUrl: trip.coverImageUrl,
      estimatedBudgetMinor: trip.estimatedBudgetMinor,
      currency: trip.currency,
      status: trip.status,
      ownerId: trip.ownerId.toString(),
    },
    role,
    members: members.map((m) => {
      const u = m.userId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
        email: string;
        avatarUrl?: string;
      };
      return {
        userId: u._id.toString(),
        name: u.name,
        email: u.email,
        avatarUrl: u.avatarUrl,
        role: m.role,
      };
    }),
    stats: {
      totalSpentMinor,
      mealEstimateMinor,
      purchasedShoppingCount,
      totalShoppingCount,
      mealsCount: meals.length,
      ideasCount,
      openPollsCount: openPolls.length,
      pendingTasksCount: upcomingTasks.length,
    },
    openPolls: openPolls.map((p) => ({
      id: p._id.toString(),
      title: p.title,
      closesAt: p.closesAt?.toISOString(),
      totalVotesCount: p.totalVotesCount,
    })),
    upcomingTasks: upcomingTasks.map((t) => ({
      id: t._id.toString(),
      title: t.title,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate?.toISOString(),
    })),
    upcomingMeals: meals.slice(0, 6).map((m) => ({
      id: m._id.toString(),
      name: m.name,
      date: m.date.toISOString(),
      mealType: m.mealType,
      status: m.status,
    })),
    recentActivity: recentLogs.map((a) => ({
      id: a._id.toString(),
      actorNameSnapshot: a.actorNameSnapshot,
      actionType: a.actionType,
      description: a.description,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
