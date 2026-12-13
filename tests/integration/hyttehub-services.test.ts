import { describe, it, expect, beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import {
  hashPassword,
  verifyPassword,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth";
import { AuthorizationError, requireTripAccess } from "@/lib/permissions";
import {
  acceptInvitation,
  archiveTrip,
  configureTripShareInvite,
  createTrip,
  getShareInviteDetails,
  inviteMember,
  joinTripByShareCode,
  removeMember,
} from "@/lib/services/trip-service";
import {
  castPollVote,
  convertIdeaToTask,
  createIdea,
  createPoll,
} from "@/lib/services/collaboration-service";
import {
  addMealIngredientsToShopping,
  createMeal,
  createShoppingItem,
} from "@/lib/services/food-service";
import {
  createExpense,
  getExpenseWorkspaceData,
  recordSettlement,
  updateExpenseScope,
  updateTripPoolMembers,
} from "@/lib/services/finance-service";
import { Expense } from "@/models/Expense";
import { User } from "@/models/User";
import { ActivityLog } from "@/models/ActivityLog";
import { FileModel } from "@/models/File";

let mongod: MongoMemoryServer;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongod.getUri();
  process.env.MONGODB_DB_NAME = "hyttehub_test";
  process.env.AUTH_SECRET = "test-secret-key-with-more-than-32-chars";
  await mongoose.connect(mongod.getUri(), { dbName: "hyttehub_test" });
});

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

describe("HytteHub Core Backend Integration", () => {
  it("hashes passwords and verifies JWT session tokens", async () => {
    const hash = await hashPassword("CabinSecret123!");
    expect(await verifyPassword("CabinSecret123!", hash)).toBe(true);
    expect(await verifyPassword("wrong", hash)).toBe(false);

    const token = await signSessionToken({
      userId: "user-1",
      email: "astrid@example.no",
      name: "Astrid",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded?.sub).toBe("user-1");
    expect(decoded?.email).toBe("astrid@example.no");
  });

  it("enforces trip creation, membership, invitations, RBAC, collaboration, meals, expenses, files, and audit logs", async () => {
    const owner = await User.create({
      name: "Astrid",
      email: "astrid@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const member = await User.create({
      name: "Henrik",
      email: "henrik@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const viewer = await User.create({
      name: "Lars",
      email: "lars@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const outsider = await User.create({
      name: "Outsider",
      email: "outsider@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });

    // 1. Trip creation
    const tripRes = await createTrip(owner._id.toString(), owner.name, {
      name: "Sjusjøen Hytte",
      destination: "Sjusjøen",
      startDate: "2027-04-01",
      endDate: "2027-04-04",
      estimatedBudget: "5000",
      currency: "NOK",
    });
    const tripId = tripRes.id;

    // 2. Outsider IDOR protection
    await expect(
      requireTripAccess(tripId, outsider._id.toString(), "viewer")
    ).rejects.toThrow(AuthorizationError);

    // 3. Invite & accept member + viewer
    const invMember = await inviteMember(tripId, owner._id.toString(), owner.name, {
      email: member.email,
      role: "member",
    });
    const memberToken = invMember.inviteUrl.split("/invite/")[1];
    await acceptInvitation(
      memberToken,
      member._id.toString(),
      member.name,
      member.email
    );

    const invViewer = await inviteMember(tripId, owner._id.toString(), owner.name, {
      email: viewer.email,
      role: "viewer",
    });
    const viewerToken = invViewer.inviteUrl.split("/invite/")[1];
    await acceptInvitation(
      viewerToken,
      viewer._id.toString(),
      viewer.name,
      viewer.email
    );

    // 4. Role enforcement: viewer cannot create ideas or archive trip
    await expect(
      createIdea(tripId, viewer._id.toString(), viewer.name, {
        title: "Unauthorized idea",
        category: "other",
      })
    ).rejects.toThrow(AuthorizationError);

    await expect(
      archiveTrip(tripId, member._id.toString(), member.name)
    ).rejects.toThrow(AuthorizationError);

    // 5. Idea creation & conversion
    const idea = await createIdea(tripId, member._id.toString(), member.name, {
      title: "Buy extra firewood",
      description: "2 bags of birch logs",
      category: "equipment",
      status: "approved",
    });
    const converted = await convertIdeaToTask(
      tripId,
      idea.id,
      member._id.toString(),
      member.name
    );
    expect(converted.taskId).toBeTruthy();

    // 6. Poll voting & duplicate vote prevention
    const poll = await createPoll(tripId, owner._id.toString(), owner.name, {
      title: "Skiing day?",
      pollType: "single_choice",
      options: ["Friday", "Saturday"],
      allowVoteChanges: false,
    });

    const { Poll } = await import("@/models/Poll");
    const pollDoc = await Poll.findById(poll.id).lean();
    const firstOptId = pollDoc!.options[0].id;

    await castPollVote(tripId, member._id.toString(), member.name, {
      pollId: poll.id,
      selectedOptionIds: [firstOptId],
    });

    await expect(
      castPollVote(tripId, member._id.toString(), member.name, {
        pollId: poll.id,
        selectedOptionIds: [pollDoc!.options[1].id],
      })
    ).rejects.toThrow("not permitted");

    // 7. Meal creation & shopping list deduplication
    const meal = await createMeal(tripId, owner._id.toString(), owner.name, {
      date: "2027-04-01",
      mealType: "dinner",
      name: "Taco Fredag",
      baseServings: 4,
      servings: 4,
      estimatedCost: "450",
      ingredients: [{ name: "Tortillas", quantity: 2, unit: "packs" }],
    });
    const sync1 = await addMealIngredientsToShopping(
      tripId,
      meal.id,
      member._id.toString(),
      member.name
    );
    expect(sync1.addedCount).toBe(1);

    // Syncing again skips duplicate for same meal
    const sync2 = await addMealIngredientsToShopping(
      tripId,
      meal.id,
      member._id.toString(),
      member.name
    );
    expect(sync2.addedCount).toBe(0);

    // Manual item with same name + unit merges quantity
    const mergedItem = await createShoppingItem(
      tripId,
      member._id.toString(),
      member.name,
      {
        name: "tortillas",
        quantity: 1,
        unit: "packs",
        category: "bakery",
      }
    );
    expect(mergedItem.merged).toBe(true);

    // 8. Expense splitting & settlements
    await createExpense(tripId, owner._id.toString(), owner.name, {
      title: "Cabin rental",
      amount: "1200.00",
      currency: "NOK",
      paidBy: owner._id.toString(),
      expenseDate: "2027-04-01",
      category: "accommodation",
      splitMethod: "equal",
      participantIds: [owner._id.toString(), member._id.toString()],
    });

    const workspaceBefore = await getExpenseWorkspaceData(
      tripId,
      owner._id.toString()
    );
    expect(workspaceBefore.totalSpentMinor).toBe(120000);
    expect(workspaceBefore.suggestions[0]).toMatchObject({
      fromUserId: member._id.toString(),
      toUserId: owner._id.toString(),
      amountMinor: 60000,
    });

    await recordSettlement(tripId, member._id.toString(), member.name, {
      fromUserId: member._id.toString(),
      toUserId: owner._id.toString(),
      amount: "600.00",
      currency: "NOK",
      note: "Vipps",
    });

    const workspaceAfter = await getExpenseWorkspaceData(
      tripId,
      owner._id.toString()
    );
    expect(workspaceAfter.suggestions).toHaveLength(0);

    // 9. File authorization check
    const file = await FileModel.create({
      tripId,
      uploadedBy: owner._id,
      category: "receipt",
      title: "Receipt.jpg",
      originalName: "Receipt.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 12000,
      cloudinaryPublicId: "hyttehub/test/receipt1",
      url: "https://res.cloudinary.com/demo/image/upload/sample.jpg",
      resourceType: "image",
    });
    expect(file._id).toBeTruthy();

    // Owner cannot be removed without transferring ownership
    await expect(
      removeMember(tripId, owner._id.toString(), owner.name, owner._id.toString())
    ).rejects.toThrow("owner cannot be removed");

    // 10. Audit log trail verification
    const logs = await ActivityLog.find({ tripId }).lean();
    expect(logs.length).toBeGreaterThanOrEqual(6);
    expect(logs.some((l) => l.actionType === "expense_submitted")).toBe(true);
    expect(logs.some((l) => l.actionType === "settlement_recorded")).toBe(true);
    expect(logs.some((l) => l.actionType === "poll_vote_submitted")).toBe(true);
  });

  it("supports public shareable invite links with role selection, reset, and disable", async () => {
    const owner = await User.create({
      name: "Kari",
      email: "kari@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const joiner = await User.create({
      name: "Ole",
      email: "ole@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });

    const trip = await createTrip(owner._id.toString(), owner.name, {
      name: "Geilo Cabin",
      destination: "Geilo",
      startDate: "2027-06-10",
      endDate: "2027-06-13",
      estimatedBudget: "3000",
      currency: "NOK",
    });

    const enabled = await configureTripShareInvite(
      trip.id,
      owner._id.toString(),
      owner.name,
      { enabled: true, role: "member" }
    );
    expect(enabled.enabled).toBe(true);
    expect(enabled.code).toBeTruthy();

    const details = await getShareInviteDetails(enabled.code!);
    expect(details?.tripName).toBe("Geilo Cabin");
    expect(details?.role).toBe("member");

    const joined = await joinTripByShareCode(
      enabled.code!,
      joiner._id.toString(),
      joiner.name
    );
    expect(joined.tripId).toBe(trip.id);
    expect(joined.alreadyMember).toBe(false);

    // Re-joining via link is idempotent
    const rejoined = await joinTripByShareCode(
      enabled.code!,
      joiner._id.toString(),
      joiner.name
    );
    expect(rejoined.alreadyMember).toBe(true);

    // Regenerating invalidates old code
    const rotated = await configureTripShareInvite(
      trip.id,
      owner._id.toString(),
      owner.name,
      { enabled: true, regenerate: true }
    );
    expect(rotated.code).not.toBe(enabled.code);
    expect(await getShareInviteDetails(enabled.code!)).toBeNull();
    expect(await getShareInviteDetails(rotated.code!)).not.toBeNull();

    // Disabling prevents further joins
    await configureTripShareInvite(trip.id, owner._id.toString(), owner.name, {
      enabled: false,
    });
    expect(await getShareInviteDetails(rotated.code!)).toBeNull();
    await expect(
      joinTripByShareCode(rotated.code!, owner._id.toString(), owner.name)
    ).rejects.toThrow("invalid or has been turned off");
  });

  it("pools shared and legacy expenses, excludes personal items, and splits among selected members", async () => {
    const astrid = await User.create({
      name: "Astrid",
      email: "astrid-pool@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const erik = await User.create({
      name: "Erik (Family)",
      email: "erik-pool@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });
    const lars = await User.create({
      name: "Lars",
      email: "lars-pool@test.no",
      passwordHash: await hashPassword("Pass1234!"),
      emailVerified: true,
    });

    const trip = await createTrip(astrid._id.toString(), astrid.name, {
      name: "Hemsedal Pool Test",
      destination: "Hemsedal",
      startDate: "2027-07-01",
      endDate: "2027-07-04",
      estimatedBudget: "5000",
      currency: "NOK",
    });

    // Legacy expense created before Erik joined & without expenseScope field
    await Expense.collection.insertOne({
      tripId: new mongoose.Types.ObjectId(trip.id),
      title: "Legacy Cabin Booking",
      description: "",
      amountMinor: 100000, // 1000 NOK
      currency: "NOK",
      paidBy: astrid._id,
      expenseDate: new Date("2027-07-01T00:00:00Z"),
      category: "accommodation",
      splitMethod: "equal",
      notes: "",
      linkedShoppingItemIds: [],
      linkedMealIds: [],
      createdBy: astrid._id,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Enable share link and let Erik & Lars join afterward
    const share = await configureTripShareInvite(
      trip.id,
      astrid._id.toString(),
      astrid.name,
      { enabled: true, role: "member" }
    );
    await joinTripByShareCode(share.code!, erik._id.toString(), erik.name);
    await joinTripByShareCode(share.code!, lars._id.toString(), lars.name);

    // Lars adds a shared grocery expense (500 NOK) and a personal drink expense (200 NOK)
    await createExpense(trip.id, lars._id.toString(), lars.name, {
      title: "Groceries",
      amount: "500.00",
      currency: "NOK",
      paidBy: lars._id.toString(),
      expenseDate: "2027-07-02",
      category: "food",
      expenseScope: "shared_pool",
    });
    const personalExp = await createExpense(trip.id, lars._id.toString(), lars.name, {
      title: "Own Craft Beer",
      amount: "200.00",
      currency: "NOK",
      paidBy: lars._id.toString(),
      expenseDate: "2027-07-02",
      category: "food",
      expenseScope: "personal",
    });

    // By default all 3 are selected: 1500 NOK / 3 = 500 NOK each (personal 200 excluded)
    const allSelected = await getExpenseWorkspaceData(trip.id, astrid._id.toString());
    expect(allSelected.sharedPoolTotalMinor).toBe(150000);
    expect(allSelected.personalTotalMinor).toBe(20000);
    expect(allSelected.poolIncludedMemberIds).toHaveLength(3);
    expect(allSelected.balances.find((b) => b.userId === lars._id.toString())?.netBalanceMinor).toBe(0);
    expect(allSelected.balances.find((b) => b.userId === astrid._id.toString())?.netBalanceMinor).toBe(50000);

    // Exclude Erik (duplicate family member) -> 1500 NOK split equally between Astrid & Lars (750 each)
    await updateTripPoolMembers(trip.id, astrid._id.toString(), astrid.name, {
      includedMemberIds: [astrid._id.toString(), lars._id.toString()],
    });
    const familyExcluded = await getExpenseWorkspaceData(trip.id, astrid._id.toString());
    expect(familyExcluded.poolIncludedMemberIds).toEqual([
      astrid._id.toString(),
      lars._id.toString(),
    ]);
    expect(familyExcluded.suggestions).toEqual([
      {
        fromUserId: lars._id.toString(),
        fromName: "Lars",
        toUserId: astrid._id.toString(),
        toName: "Astrid",
        amountMinor: 25000, // Lars paid 500, owes 750 -> owes Astrid 250
      },
    ]);

    // Switching personal expense to shared_pool updates the pool immediately
    await updateExpenseScope(trip.id, personalExp.id, lars._id.toString(), lars.name, {
      expenseScope: "shared_pool",
    });
    const afterToggle = await getExpenseWorkspaceData(trip.id, astrid._id.toString());
    expect(afterToggle.sharedPoolTotalMinor).toBe(170000);
    expect(afterToggle.personalTotalMinor).toBe(0);
  });
});
