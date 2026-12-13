import { type TripRole } from "@/constants";

const ROLE_WEIGHT: Record<TripRole, number> = {
  viewer: 1,
  member: 2,
  admin: 3,
  owner: 4,
};

export function hasMinimumRole(role: TripRole, required: TripRole): boolean {
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[required];
}

export function canManageMembers(role: TripRole): boolean {
  return role === "owner" || role === "admin";
}

export function canModifyTripSettings(role: TripRole): boolean {
  return role === "owner" || role === "admin";
}

export function canArchiveOrDeleteTrip(role: TripRole): boolean {
  return role === "owner";
}

export function canModerateContent(role: TripRole): boolean {
  return role === "owner" || role === "admin";
}

export function canParticipate(role: TripRole): boolean {
  return role !== "viewer";
}

export function canEditOrDeleteOwnResource(
  role: TripRole,
  actorUserId: string,
  authorUserId: string
): boolean {
  if (canModerateContent(role)) return true;
  if (role === "member" && actorUserId === authorUserId) return true;
  return false;
}
