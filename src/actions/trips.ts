"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import {
  archiveTrip,
  configureTripShareInvite,
  createTrip,
  deleteTrip,
  inviteMember,
  removeMember,
  revokeInvitation,
  updateMemberRole,
  updateTrip,
} from "@/lib/services/trip-service";

export async function createTripAction(input: unknown) {
  try {
    const user = await requireUser();
    const res = await createTrip(user.id, user.name, input);
    revalidatePath("/dashboard");
    revalidatePath("/trips");
    return { ok: true, trip: res };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to create trip" };
  }
}

export async function updateTripAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    await updateTrip(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}`);
    revalidatePath(`/trips/${tripId}/settings`);
    revalidatePath("/trips");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to update trip" };
  }
}

export async function archiveTripAction(tripId: string) {
  try {
    const user = await requireUser();
    await archiveTrip(tripId, user.id, user.name);
    revalidatePath(`/trips/${tripId}`);
    revalidatePath("/trips");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to archive trip" };
  }
}

export async function deleteTripAction(tripId: string) {
  try {
    const user = await requireUser();
    await deleteTrip(tripId, user.id, user.name);
    revalidatePath("/trips");
    revalidatePath("/dashboard");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to delete trip" };
  }
}

export async function inviteMemberAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const res = await inviteMember(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/members`);
    revalidatePath(`/trips/${tripId}/activity`);
    return { ok: true, invitation: res };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to send invitation" };
  }
}

export async function revokeInvitationAction(tripId: string, invitationId: string) {
  try {
    const user = await requireUser();
    await revokeInvitation(tripId, invitationId, user.id, user.name);
    revalidatePath(`/trips/${tripId}/members`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to revoke invitation" };
  }
}

export async function updateMemberRoleAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    await updateMemberRole(tripId, user.id, user.name, input);
    revalidatePath(`/trips/${tripId}/members`);
    revalidatePath(`/trips/${tripId}`);
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to update role" };
  }
}

export async function updateShareInviteAction(tripId: string, input: unknown) {
  try {
    const user = await requireUser();
    const shareInvite = await configureTripShareInvite(
      tripId,
      user.id,
      user.name,
      input
    );
    revalidatePath(`/trips/${tripId}/members`);
    revalidatePath(`/trips/${tripId}/activity`);
    return { ok: true, shareInvite };
  } catch (err) {
    return {
      error:
        err instanceof Error ? err.message : "Unable to update share invite link",
    };
  }
}

export async function removeMemberAction(tripId: string, memberUserId: string) {
  try {
    const user = await requireUser();
    await removeMember(tripId, user.id, user.name, memberUserId);
    revalidatePath(`/trips/${tripId}/members`);
    revalidatePath("/trips");
    return { ok: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Unable to remove member" };
  }
}
