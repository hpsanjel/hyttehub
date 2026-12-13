import crypto from "node:crypto";
import mongoose from "mongoose";
import { connectDB } from "@/lib/mongodb";
import {
  AuthorizationError,
  canEditOrDeleteOwnResource,
  canModerateContent,
  requireTripAccess,
} from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { createNotification, notifyTripMembers } from "@/lib/notifications";
import { sanitizeSearchRegex } from "@/lib/utils";
import {
  commentSchema,
  discussionCreateSchema,
  ideaSchema,
  pollCreateSchema,
  pollVoteSchema,
} from "@/lib/validations/collaboration";
import { Idea } from "@/models/Idea";
import { Poll } from "@/models/Poll";
import { PollVote } from "@/models/PollVote";
import { Discussion } from "@/models/Discussion";
import { Comment, type CommentTargetType } from "@/models/Comment";
import { Reaction, type ReactionTargetType, type ReactionValue } from "@/models/Reaction";
import { Task } from "@/models/Task";
import { Meal } from "@/models/Meal";
import { TripMember } from "@/models/TripMember";

interface PopulatedAuthor {
  _id: mongoose.Types.ObjectId;
  name: string;
  avatarUrl?: string;
}

function mapAuthor(author: unknown): { id: string; name: string; avatarUrl?: string } {
  if (author && typeof author === "object" && "name" in author) {
    const a = author as PopulatedAuthor;
    return {
      id: a._id.toString(),
      name: a.name,
      avatarUrl: a.avatarUrl,
    };
  }
  return { id: String(author || ""), name: "Member" };
}

async function resolveMentions(tripId: string, content: string): Promise<string[]> {
  const members = await TripMember.find({ tripId })
    .populate("userId", "name")
    .lean();
  const mentionedIds: string[] = [];
  const lower = content.toLowerCase();

  for (const m of members) {
    const u = m.userId as unknown as { _id: mongoose.Types.ObjectId; name: string };
    if (!u?.name) continue;
    const firstToken = u.name.split(" ")[0]?.toLowerCase();
    if (
      lower.includes(`@${u.name.toLowerCase()}`) ||
      (firstToken && firstToken.length >= 2 && lower.includes(`@${firstToken}`))
    ) {
      mentionedIds.push(u._id.toString());
    }
  }
  return Array.from(new Set(mentionedIds));
}

// ============================================================================
// IDEAS
// ============================================================================

export async function listIdeas(
  tripId: string,
  userId: string,
  filters?: { search?: string; category?: string; sort?: "latest" | "popular" }
) {
  await requireTripAccess(tripId, userId, "viewer");

  const query: Record<string, unknown> = { tripId };
  if (filters?.category && filters.category !== "all") {
    query.category = filters.category;
  }
  if (filters?.search?.trim()) {
    const regex = new RegExp(sanitizeSearchRegex(filters.search.trim()), "i");
    query.$or = [{ title: regex }, { description: regex }];
  }

  const sortOrder: Record<string, 1 | -1> =
    filters?.sort === "popular"
      ? { likesCount: -1, createdAt: -1 }
      : { createdAt: -1 };

  const ideas = await Idea.find(query)
    .populate("authorId", "name avatarUrl")
    .sort(sortOrder)
    .limit(100)
    .lean();

  const ideaIds = ideas.map((i) => i._id);
  const myReactions = await Reaction.find({
    tripId,
    targetType: "idea",
    targetId: { $in: ideaIds },
    userId,
  }).lean();
  const reactionMap = new Map(
    myReactions.map((r) => [r.targetId.toString(), r.value])
  );

  return ideas.map((idea) => ({
    id: idea._id.toString(),
    title: idea.title,
    description: idea.description,
    category: idea.category,
    status: idea.status,
    imageUrl: idea.imageUrl,
    likesCount: idea.likesCount,
    dislikesCount: idea.dislikesCount,
    commentsCount: idea.commentsCount,
    myReaction: reactionMap.get(idea._id.toString()) ?? null,
    convertedEntityType: idea.convertedEntityType,
    convertedEntityId: idea.convertedEntityId?.toString(),
    author: mapAuthor(idea.authorId),
    createdAt: idea.createdAt.toISOString(),
  }));
}

export async function createIdea(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = ideaSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid idea input");
  }

  const data = parsed.data;
  const idea = await Idea.create({
    tripId,
    authorId: userId,
    title: data.title,
    description: data.description,
    category: data.category,
    status: data.status,
    imageUrl: data.imageUrl || undefined,
    imagePublicId: data.imagePublicId || undefined,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "idea_created",
    entityType: "idea",
    entityId: idea._id.toString(),
    description: `${userName} proposed idea "${idea.title}"`,
    newValues: { title: idea.title, category: idea.category },
  });

  await notifyTripMembers({
    tripId,
    actorId: userId,
    type: "idea_created",
    title: "New Trip Idea",
    message: `${userName} suggested: "${idea.title}"`,
    link: `/trips/${tripId}/ideas`,
  });

  return { id: idea._id.toString() };
}

export async function updateIdea(
  tripId: string,
  ideaId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const idea = await Idea.findOne({ _id: ideaId, tripId });
  if (!idea) throw new Error("Idea not found");

  if (!canEditOrDeleteOwnResource(role, userId, idea.authorId.toString())) {
    throw new AuthorizationError("You can only edit your own ideas", 403);
  }

  const parsed = ideaSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid idea input");
  }

  const prev = { title: idea.title, status: idea.status, category: idea.category };
  idea.title = parsed.data.title;
  idea.description = parsed.data.description;
  idea.category = parsed.data.category;
  idea.status = parsed.data.status;
  if (parsed.data.imageUrl !== undefined) {
    idea.imageUrl = parsed.data.imageUrl || undefined;
  }
  await idea.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "idea_edited",
    entityType: "idea",
    entityId: ideaId,
    description: `${userName} updated idea "${idea.title}"`,
    previousValues: prev,
    newValues: { title: idea.title, status: idea.status, category: idea.category },
  });

  return { ok: true };
}

export async function deleteIdea(
  tripId: string,
  ideaId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const idea = await Idea.findOne({ _id: ideaId, tripId });
  if (!idea) throw new Error("Idea not found");

  if (!canEditOrDeleteOwnResource(role, userId, idea.authorId.toString())) {
    throw new AuthorizationError("You can only delete your own ideas", 403);
  }

  await Promise.all([
    Idea.deleteOne({ _id: ideaId }),
    Comment.deleteMany({ tripId, targetType: "idea", targetId: ideaId }),
    Reaction.deleteMany({ tripId, targetType: "idea", targetId: ideaId }),
  ]);

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "idea_deleted",
    entityType: "idea",
    entityId: ideaId,
    description: `${userName} deleted idea "${idea.title}"`,
  });

  return { ok: true };
}

export async function toggleReaction(
  tripId: string,
  targetType: ReactionTargetType,
  targetId: string,
  userId: string,
  value: ReactionValue
) {
  await requireTripAccess(tripId, userId, "member");

  const existing = await Reaction.findOne({
    tripId,
    targetType,
    targetId,
    userId,
  });

  if (existing && existing.value === value) {
    await Reaction.deleteOne({ _id: existing._id });
  } else if (existing) {
    existing.value = value;
    await existing.save();
  } else {
    await Reaction.create({ tripId, targetType, targetId, userId, value });
  }

  if (targetType === "idea") {
    const [likesCount, dislikesCount] = await Promise.all([
      Reaction.countDocuments({ targetType: "idea", targetId, value: "like" }),
      Reaction.countDocuments({ targetType: "idea", targetId, value: "dislike" }),
    ]);
    await Idea.updateOne({ _id: targetId }, { $set: { likesCount, dislikesCount } });
  } else if (targetType === "meal") {
    const votesCount = await Reaction.countDocuments({
      targetType: "meal",
      targetId,
      value: "vote",
    });
    await Meal.updateOne({ _id: targetId }, { $set: { votesCount } });
  }

  return { ok: true };
}

export async function convertIdeaToTask(
  tripId: string,
  ideaId: string,
  userId: string,
  userName: string
) {
  await requireTripAccess(tripId, userId, "member");
  const idea = await Idea.findOne({ _id: ideaId, tripId });
  if (!idea) throw new Error("Idea not found");

  const task = await Task.create({
    tripId,
    title: idea.title,
    description: idea.description,
    createdBy: userId,
    priority: "medium",
    status: "todo",
    category: idea.category === "food" ? "cooking" : "general",
  });

  idea.status = "implemented";
  idea.convertedEntityType = "task";
  idea.convertedEntityId = task._id;
  await idea.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "idea_converted_to_task",
    entityType: "idea",
    entityId: ideaId,
    description: `${userName} converted idea "${idea.title}" into a task`,
    metadata: { taskId: task._id.toString() },
  });

  return { taskId: task._id.toString() };
}

export async function convertIdeaToMeal(
  tripId: string,
  ideaId: string,
  userId: string,
  userName: string,
  dateString: string
) {
  const { trip } = await requireTripAccess(tripId, userId, "member");
  const idea = await Idea.findOne({ _id: ideaId, tripId });
  if (!idea) throw new Error("Idea not found");

  const mealDate = dateString
    ? new Date(`${dateString}T00:00:00.000Z`)
    : trip.startDate;

  const meal = await Meal.create({
    tripId,
    date: mealDate,
    mealType: "dinner",
    name: idea.title,
    description: idea.description,
    status: "suggested",
    createdBy: userId,
  });

  idea.status = "implemented";
  idea.convertedEntityType = "meal";
  idea.convertedEntityId = meal._id;
  await idea.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "idea_converted_to_meal",
    entityType: "idea",
    entityId: ideaId,
    description: `${userName} converted idea "${idea.title}" into a meal`,
    metadata: { mealId: meal._id.toString() },
  });

  return { mealId: meal._id.toString() };
}

// ============================================================================
// POLLS
// ============================================================================

export async function listPolls(tripId: string, userId: string) {
  await requireTripAccess(tripId, userId, "viewer");

  const polls = await Poll.find({ tripId })
    .populate("createdBy", "name avatarUrl")
    .sort({ closed: 1, createdAt: -1 })
    .lean();

  const pollIds = polls.map((p) => p._id);
  const votes = await PollVote.find({ tripId, pollId: { $in: pollIds } })
    .populate("userId", "name")
    .lean();

  const votesByPoll = new Map<string, typeof votes>();
  for (const v of votes) {
    const pid = v.pollId.toString();
    const list = votesByPoll.get(pid) ?? [];
    list.push(v);
    votesByPoll.set(pid, list);
  }

  const now = Date.now();
  return polls.map((poll) => {
    const pid = poll._id.toString();
    const pollVotes = votesByPoll.get(pid) ?? [];
    const myVote = pollVotes.find((v) => {
      const uid =
        v.userId && typeof v.userId === "object" && "_id" in v.userId
          ? (v.userId as unknown as { _id: mongoose.Types.ObjectId })._id.toString()
          : String(v.userId);
      return uid === userId;
    });

    const isExpired = Boolean(poll.closesAt && poll.closesAt.getTime() <= now);
    const isEffectivelyClosed = poll.closed || isExpired;

    const canSeeResults =
      poll.visibility === "public" ||
      (poll.visibility === "after_vote" && Boolean(myVote)) ||
      (poll.visibility === "after_close" && isEffectivelyClosed);

    const optionResults = poll.options.map((opt) => {
      let count = 0;
      let bordaScore = 0;
      const voters: string[] = [];

      for (const v of pollVotes) {
        if (poll.pollType === "ranked") {
          const rankIndex = v.rankedOptionIds.indexOf(opt.id);
          if (rankIndex !== -1) {
            if (rankIndex === 0) count++;
            bordaScore += Math.max(0, poll.options.length - rankIndex);
            if (!poll.anonymous) {
              const u = v.userId as unknown as { name?: string };
              if (u?.name) voters.push(`${u.name} (#${rankIndex + 1})`);
            }
          }
        } else if (v.selectedOptionIds.includes(opt.id)) {
          count++;
          if (!poll.anonymous) {
            const u = v.userId as unknown as { name?: string };
            if (u?.name) voters.push(u.name);
          }
        }
      }

      return {
        id: opt.id,
        label: opt.label,
        votes: count,
        score: poll.pollType === "ranked" ? bordaScore : count,
        voters: poll.anonymous ? [] : voters,
      };
    });

    return {
      id: pid,
      title: poll.title,
      description: poll.description,
      pollType: poll.pollType,
      options: poll.options,
      startsAt: poll.startsAt.toISOString(),
      closesAt: poll.closesAt?.toISOString(),
      anonymous: poll.anonymous,
      allowVoteChanges: poll.allowVoteChanges,
      allowMultiple: poll.allowMultiple,
      maxSelections: poll.maxSelections,
      visibility: poll.visibility,
      closed: isEffectivelyClosed,
      totalVotesCount: pollVotes.length,
      canSeeResults,
      results: canSeeResults ? optionResults : [],
      myVote: myVote
        ? {
            selectedOptionIds: myVote.selectedOptionIds,
            rankedOptionIds: myVote.rankedOptionIds,
          }
        : null,
      author: mapAuthor(poll.createdBy),
      createdAt: poll.createdAt.toISOString(),
    };
  });
}

export async function createPoll(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = pollCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid poll details");
  }

  const data = parsed.data;
  const rawOptions =
    data.pollType === "yes_no" ? ["Yes", "No"] : data.options;

  const options = rawOptions.map((label) => ({
    id: crypto.randomUUID().slice(0, 8),
    label,
  }));

  const allowMultiple =
    data.pollType === "multiple_choice" ? true : data.allowMultiple;
  const maxSelections = allowMultiple
    ? Math.min(data.maxSelections, options.length)
    : 1;

  const poll = await Poll.create({
    tripId,
    createdBy: userId,
    title: data.title,
    description: data.description,
    pollType: data.pollType,
    options,
    startsAt: data.startsAt ? new Date(data.startsAt) : new Date(),
    closesAt: data.closesAt ? new Date(data.closesAt) : undefined,
    anonymous: data.anonymous,
    allowVoteChanges: data.allowVoteChanges,
    allowMultiple,
    maxSelections,
    visibility: data.visibility,
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "poll_created",
    entityType: "poll",
    entityId: poll._id.toString(),
    description: `${userName} created poll "${poll.title}"`,
    metadata: { pollType: poll.pollType, optionCount: options.length },
  });

  await notifyTripMembers({
    tripId,
    actorId: userId,
    type: "poll_created",
    title: "New Poll Open",
    message: `${userName} started a poll: "${poll.title}"`,
    link: `/trips/${tripId}/polls`,
  });

  return { id: poll._id.toString() };
}

export async function castPollVote(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = pollVoteSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid vote");
  }

  const { pollId, selectedOptionIds, rankedOptionIds } = parsed.data;
  const poll = await Poll.findOne({ _id: pollId, tripId });
  if (!poll) throw new Error("Poll not found");

  if (poll.closed || (poll.closesAt && poll.closesAt.getTime() <= Date.now())) {
    throw new Error("This poll is already closed");
  }
  if (poll.startsAt.getTime() > Date.now()) {
    throw new Error("Voting has not started yet");
  }

  const validIds = new Set(poll.options.map((o) => o.id));
  const uniqueSelected = Array.from(new Set(selectedOptionIds));
  const uniqueRanked = Array.from(new Set(rankedOptionIds));

  if (poll.pollType === "ranked") {
    if (uniqueRanked.length === 0 || uniqueRanked.some((id) => !validIds.has(id))) {
      throw new Error("Please rank valid poll options");
    }
  } else {
    if (uniqueSelected.length === 0 || uniqueSelected.some((id) => !validIds.has(id))) {
      throw new Error("Please select a valid option");
    }
    if (!poll.allowMultiple && uniqueSelected.length > 1) {
      throw new Error("This poll allows only one choice");
    }
    if (uniqueSelected.length > poll.maxSelections) {
      throw new Error(`Maximum ${poll.maxSelections} selections allowed`);
    }
  }

  const existing = await PollVote.findOne({ pollId, userId });
  if (existing && !poll.allowVoteChanges) {
    throw new Error("Vote changes are not permitted on this poll");
  }

  const isChange = Boolean(existing);

  if (existing) {
    existing.selectedOptionIds = poll.pollType === "ranked" ? [] : uniqueSelected;
    existing.rankedOptionIds = poll.pollType === "ranked" ? uniqueRanked : [];
    await existing.save();
  } else {
    await PollVote.create({
      tripId,
      pollId,
      userId,
      selectedOptionIds: poll.pollType === "ranked" ? [] : uniqueSelected,
      rankedOptionIds: poll.pollType === "ranked" ? uniqueRanked : [],
    });
    const totalVotesCount = await PollVote.countDocuments({ pollId });
    poll.totalVotesCount = totalVotesCount;
    await poll.save();
  }

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: isChange ? "poll_vote_changed" : "poll_vote_submitted",
    entityType: "poll",
    entityId: pollId,
    description: `${userName} ${isChange ? "changed their vote on" : "voted in"} "${poll.title}"`,
    metadata: poll.anonymous ? { anonymous: true } : undefined,
  });

  return { ok: true };
}

export async function closePoll(
  tripId: string,
  pollId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const poll = await Poll.findOne({ _id: pollId, tripId });
  if (!poll) throw new Error("Poll not found");

  if (!canEditOrDeleteOwnResource(role, userId, poll.createdBy.toString())) {
    throw new AuthorizationError("Only the poll creator or admins can close this poll", 403);
  }

  poll.closed = true;
  poll.closedAt = new Date();
  poll.closedBy = new mongoose.Types.ObjectId(userId);
  await poll.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "poll_closed",
    entityType: "poll",
    entityId: pollId,
    description: `${userName} closed poll "${poll.title}"`,
  });

  return { ok: true };
}

// ============================================================================
// DISCUSSIONS & COMMENTS
// ============================================================================

export async function listDiscussions(
  tripId: string,
  userId: string,
  filters?: { search?: string; category?: string }
) {
  await requireTripAccess(tripId, userId, "viewer");

  const query: Record<string, unknown> = { tripId };
  if (filters?.category && filters.category !== "all") {
    query.category = filters.category;
  }
  if (filters?.search?.trim()) {
    const regex = new RegExp(sanitizeSearchRegex(filters.search.trim()), "i");
    query.$or = [{ title: regex }, { content: regex }];
  }

  const discussions = await Discussion.find(query)
    .populate("authorId", "name avatarUrl")
    .sort({ pinned: -1, lastActivityAt: -1 })
    .limit(100)
    .lean();

  const ids = discussions.map((d) => d._id);
  const myReactions = await Reaction.find({
    tripId,
    targetType: "discussion",
    targetId: { $in: ids },
    userId,
  }).lean();
  const myReactionMap = new Map(
    myReactions.map((r) => [r.targetId.toString(), r.value])
  );

  const reactionCounts = await Reaction.aggregate<{
    _id: mongoose.Types.ObjectId;
    count: number;
  }>([
    { $match: { tripId: new mongoose.Types.ObjectId(tripId), targetType: "discussion", targetId: { $in: ids } } },
    { $group: { _id: "$targetId", count: { $sum: 1 } } },
  ]);
  const countMap = new Map(reactionCounts.map((c) => [c._id.toString(), c.count]));

  return discussions.map((d) => ({
    id: d._id.toString(),
    title: d.title,
    content: d.content,
    category: d.category,
    pinned: d.pinned,
    imageUrl: d.imageUrl,
    replyCount: d.replyCount,
    reactionsCount: countMap.get(d._id.toString()) ?? 0,
    myReaction: myReactionMap.get(d._id.toString()) ?? null,
    lastActivityAt: d.lastActivityAt.toISOString(),
    author: mapAuthor(d.authorId),
    createdAt: d.createdAt.toISOString(),
  }));
}

export async function createDiscussion(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = discussionCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid discussion input");
  }

  const data = parsed.data;
  const mentions = await resolveMentions(tripId, data.content);

  const discussion = await Discussion.create({
    tripId,
    authorId: userId,
    title: data.title,
    content: data.content,
    category: data.category,
    imageUrl: data.imageUrl || undefined,
    imagePublicId: data.imagePublicId || undefined,
    mentions,
    lastActivityAt: new Date(),
  });

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "discussion_created",
    entityType: "discussion",
    entityId: discussion._id.toString(),
    description: `${userName} started discussion "${discussion.title}"`,
    metadata: { category: discussion.category },
  });

  await Promise.all(
    mentions
      .filter((id) => id !== userId)
      .map((mentionedId) =>
        createNotification({
          userId: mentionedId,
          tripId,
          actorId: userId,
          type: "mention",
          title: `Mentioned in ${discussion.title}`,
          message: `${userName} mentioned you in a discussion.`,
          link: `/trips/${tripId}/discussions`,
          sendEmailIfPreferred: true,
        })
      )
  );

  return { id: discussion._id.toString() };
}

export async function togglePinDiscussion(
  tripId: string,
  discussionId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "admin");
  if (!canModerateContent(role)) {
    throw new AuthorizationError("Only admins or owners can pin discussions", 403);
  }
  const discussion = await Discussion.findOne({ _id: discussionId, tripId });
  if (!discussion) throw new Error("Discussion not found");

  discussion.pinned = !discussion.pinned;
  await discussion.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: discussion.pinned ? "discussion_pinned" : "discussion_unpinned",
    entityType: "discussion",
    entityId: discussionId,
    description: `${userName} ${discussion.pinned ? "pinned" : "unpinned"} "${discussion.title}"`,
  });

  return { pinned: discussion.pinned };
}

export async function deleteDiscussion(
  tripId: string,
  discussionId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const discussion = await Discussion.findOne({ _id: discussionId, tripId });
  if (!discussion) throw new Error("Discussion not found");

  if (!canEditOrDeleteOwnResource(role, userId, discussion.authorId.toString())) {
    throw new AuthorizationError("You can only delete your own discussions", 403);
  }

  await Promise.all([
    Discussion.deleteOne({ _id: discussionId }),
    Comment.deleteMany({ tripId, targetType: "discussion", targetId: discussionId }),
    Reaction.deleteMany({ tripId, targetType: "discussion", targetId: discussionId }),
  ]);

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "discussion_deleted",
    entityType: "discussion",
    entityId: discussionId,
    description: `${userName} deleted discussion "${discussion.title}"`,
  });

  return { ok: true };
}

export async function listComments(
  tripId: string,
  targetType: CommentTargetType,
  targetId: string,
  userId: string
) {
  await requireTripAccess(tripId, userId, "viewer");
  await connectDB();

  const comments = await Comment.find({ tripId, targetType, targetId })
    .populate("authorId", "name avatarUrl")
    .sort({ createdAt: 1 })
    .lean();

  return comments.map((c) => ({
    id: c._id.toString(),
    targetType: c.targetType,
    targetId: c.targetId.toString(),
    parentCommentId: c.parentCommentId?.toString(),
    content: c.content,
    imageUrl: c.imageUrl,
    editedAt: c.editedAt?.toISOString(),
    author: mapAuthor(c.authorId),
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function createComment(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = commentSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid comment");
  }

  const data = parsed.data;
  const mentions = await resolveMentions(tripId, data.content);

  const comment = await Comment.create({
    tripId,
    targetType: data.targetType,
    targetId: data.targetId,
    parentCommentId: data.parentCommentId || undefined,
    authorId: userId,
    content: data.content,
    imageUrl: data.imageUrl || undefined,
    imagePublicId: data.imagePublicId || undefined,
    mentions,
  });

  if (data.targetType === "idea") {
    await Idea.updateOne({ _id: data.targetId }, { $inc: { commentsCount: 1 } });
  } else if (data.targetType === "discussion") {
    const disc = await Discussion.findByIdAndUpdate(
      data.targetId,
      { $inc: { replyCount: 1 }, $set: { lastActivityAt: new Date() } },
      { new: true }
    );
    if (disc && disc.authorId.toString() !== userId) {
      await createNotification({
        userId: disc.authorId.toString(),
        tripId,
        actorId: userId,
        type: "discussion_reply",
        title: `New reply on "${disc.title}"`,
        message: `${userName} replied to your discussion.`,
        link: `/trips/${tripId}/discussions`,
      });
    }
  }

  await Promise.all(
    mentions
      .filter((id) => id !== userId)
      .map((mentionedId) =>
        createNotification({
          userId: mentionedId,
          tripId,
          actorId: userId,
          type: "mention",
          title: "You were mentioned",
          message: `${userName} mentioned you in a comment.`,
          link:
            data.targetType === "idea"
              ? `/trips/${tripId}/ideas`
              : data.targetType === "discussion"
                ? `/trips/${tripId}/discussions`
                : `/trips/${tripId}`,
          sendEmailIfPreferred: true,
        })
      )
  );

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "comment_posted",
    entityType: "comment",
    entityId: comment._id.toString(),
    description: `${userName} posted a comment on ${data.targetType}`,
    metadata: { targetType: data.targetType, targetId: data.targetId },
  });

  return { id: comment._id.toString() };
}

export async function deleteComment(
  tripId: string,
  commentId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const comment = await Comment.findOne({ _id: commentId, tripId });
  if (!comment) throw new Error("Comment not found");

  if (!canEditOrDeleteOwnResource(role, userId, comment.authorId.toString())) {
    throw new AuthorizationError("You can only delete your own comments", 403);
  }

  await Comment.deleteOne({ _id: commentId });
  if (comment.targetType === "idea") {
    await Idea.updateOne({ _id: comment.targetId }, { $inc: { commentsCount: -1 } });
  } else if (comment.targetType === "discussion") {
    await Discussion.updateOne({ _id: comment.targetId }, { $inc: { replyCount: -1 } });
  }

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "comment_deleted",
    entityType: "comment",
    entityId: commentId,
    description: `${userName} deleted a comment`,
  });

  return { ok: true };
}
