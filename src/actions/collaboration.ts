"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import type { ReactionTargetType, ReactionValue } from "@/models/Reaction";
import type { CommentTargetType } from "@/models/Comment";
import {
  castPollVote,
  closePoll,
  convertIdeaToMeal,
  convertIdeaToTask,
  createComment,
  createDiscussion,
  createIdea,
  createPoll,
  deleteComment,
  deleteDiscussion,
  deleteIdea,
  listComments,
  togglePinDiscussion,
  toggleReaction,
  updateIdea,
} from "@/lib/services/collaboration-service";

export async function createIdeaAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createIdea(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/ideas`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create idea" };
  }
}

export async function updateIdeaAction(
  tripId: string,
  ideaId: string,
  input: unknown
) {
  try {
    const user = await requireUser();
    await updateIdea(tripId, ideaId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/ideas`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to update idea" };
  }
}

export async function deleteIdeaAction(tripId: string, ideaId: string) {
  try {
    const user = await requireUser();
    await deleteIdea(tripId, ideaId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/ideas`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete idea" };
  }
}

export async function reactAction(
  tripId: string,
  targetType: ReactionTargetType,
  targetId: string,
  value: ReactionValue
) {
  try {
    const user = await requireUser();
    await toggleReaction(tripId, targetType, targetId, user.id, value);
    revalidatePath(`/trips/${tripId}/ideas`);
    revalidatePath(`/trips/${tripId}/discussions`);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to react" };
  }
}

export async function convertIdeaToTaskAction(tripId: string, ideaId: string) {
  try {
    const user = await requireUser();
    const res = await convertIdeaToTask(tripId, ideaId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/ideas`);
    revalidatePath(`/trips/${tripId}/tasks`);
    return { ok: true, taskId: res.taskId };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Conversion failed" };
  }
}

export async function convertIdeaToMealAction(
  tripId: string,
  ideaId: string,
  dateString: string
) {
  try {
    const user = await requireUser();
    const res = await convertIdeaToMeal(tripId, ideaId, user.id, user.name, dateString);
    revalidatePath(`/trips/${tripId}/ideas`);
    revalidatePath(`/trips/${tripId}/meals`);
    return { ok: true, mealId: res.mealId };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Conversion failed" };
  }
}

export async function createPollAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createPoll(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/polls`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create poll" };
  }
}

export async function votePollAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    await castPollVote(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/polls`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Vote failed" };
  }
}

export async function closePollAction(tripId: string, pollId: string) {
  try {
    const user = await requireUser();
    await closePoll(tripId, pollId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/polls`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to close poll" };
  }
}

export async function createDiscussionAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await createDiscussion(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/discussions`);
    return { ok: true, id: res.id };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create topic" };
  }
}

export async function togglePinDiscussionAction(tripId: string, discussionId: string) {
  try {
    const user = await requireUser();
    await togglePinDiscussion(tripId, discussionId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/discussions`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to pin discussion" };
  }
}

export async function deleteDiscussionAction(tripId: string, discussionId: string) {
  try {
    const user = await requireUser();
    await deleteDiscussion(tripId, discussionId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/discussions`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete discussion" };
  }
}

export async function loadCommentsAction(
  tripId: string,
  targetType: CommentTargetType,
  targetId: string
) {
  try {
    const user = await requireUser();
    const comments = await listComments(tripId, targetType, targetId, user.id);
    return { ok: true, comments };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to load comments" };
  }
}

export async function createCommentAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    await createComment(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/ideas`);
    revalidatePath(`/trips/${tripId}/discussions`);
    revalidatePath(`/trips/${tripId}/meals`);
    revalidatePath(`/trips/${tripId}/tasks`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to post comment" };
  }
}

export async function deleteCommentAction(tripId: string, commentId: string) {
  try {
    const user = await requireUser();
    await deleteComment(tripId, commentId, user.id, user.name);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to delete comment" };
  }
}
