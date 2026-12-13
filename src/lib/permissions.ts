import mongoose from "mongoose";
import { type TripRole } from "@/constants";
import { connectDB } from "./mongodb";
import { Trip, type ITrip } from "@/models/Trip";
import { TripMember, type ITripMember } from "@/models/TripMember";
import { hasMinimumRole } from "./roles";

export * from "./roles";

export interface TripAuthorizationContext {
  trip: ITrip;
  membership: ITripMember;
  role: TripRole;
}

export class AuthorizationError extends Error {
  statusCode: number;
  constructor(message = "Forbidden", statusCode = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.statusCode = statusCode;
  }
}

/**
 * Verifies that `userId` is a member of `tripId` and satisfies `minRole`.
 * Protects against IDOR by validating ObjectIds and strictly scoping by tripId + userId.
 */
export async function requireTripAccess(
  tripId: string,
  userId: string,
  minRole: TripRole = "viewer"
): Promise<TripAuthorizationContext> {
  if (!mongoose.Types.ObjectId.isValid(tripId)) {
    throw new AuthorizationError("Invalid trip identifier", 400);
  }
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AuthorizationError("Unauthorized", 401);
  }

  await connectDB();

  const [trip, membership] = await Promise.all([
    Trip.findById(tripId),
    TripMember.findOne({ tripId, userId }),
  ]);

  if (!trip) {
    throw new AuthorizationError("Trip not found", 404);
  }

  if (!membership) {
    throw new AuthorizationError("You do not have access to this trip", 403);
  }

  if (!hasMinimumRole(membership.role, minRole)) {
    throw new AuthorizationError(
      `This action requires at least '${minRole}' permissions`,
      403
    );
  }

  return {
    trip,
    membership,
    role: membership.role,
  };
}
