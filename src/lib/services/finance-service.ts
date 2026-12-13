import mongoose from "mongoose";
import { withOptionalTransaction } from "@/lib/mongodb";
import {
  AuthorizationError,
  canEditOrDeleteOwnResource,
  requireTripAccess,
} from "@/lib/permissions";
import { recordAuditLog } from "@/lib/audit";
import { createNotification, notifyTripMembers } from "@/lib/notifications";
import { parseDateOnly } from "@/lib/utils/dates";
import {
  calculateBalancesAndSettlements,
  calculateEqualSplit,
  calculatePercentageSplit,
  parseToMinorUnits,
  validateCustomSplit,
} from "@/lib/utils/money";
import {
  expenseCreateSchema,
  settlementCreateSchema,
  updateExpenseScopeSchema,
  updatePoolMembersSchema,
} from "@/lib/validations/finance";
import type { ExpenseScope } from "@/constants";
import { Expense } from "@/models/Expense";
import { ExpenseSplit } from "@/models/ExpenseSplit";
import { Settlement } from "@/models/Settlement";
import { TripMember } from "@/models/TripMember";
import { Meal } from "@/models/Meal";
import { FileModel } from "@/models/File";

export async function getExpenseWorkspaceData(tripId: string, userId: string) {
  const { trip } = await requireTripAccess(tripId, userId, "viewer");

  const [members, expenses, splits, settlements, meals] = await Promise.all([
    TripMember.find({ tripId }).populate("userId", "name avatarUrl").lean(),
    Expense.find({ tripId })
      .populate("paidBy", "name avatarUrl")
      .sort({ expenseDate: -1, createdAt: -1 })
      .lean(),
    ExpenseSplit.find({ tripId }).lean(),
    Settlement.find({ tripId })
      .populate("fromUserId", "name")
      .populate("toUserId", "name")
      .sort({ settledAt: -1 })
      .lean(),
    Meal.find({ tripId }).select("estimatedCostMinor").lean(),
  ]);

  const memberList = members.map((m) => {
    const u = m.userId as unknown as {
      _id: mongoose.Types.ObjectId;
      name: string;
      avatarUrl?: string;
    };
    return {
      userId: u._id.toString(),
      name: u.name,
      avatarUrl: u.avatarUrl,
    };
  });
  const memberNameMap = new Map(memberList.map((m) => [m.userId, m.name]));

  const splitsByExpense = new Map<
    string,
    Array<{ userId: string; userName: string; amountMinor: number; percentage?: number }>
  >();

  for (const s of splits) {
    const eid = s.expenseId.toString();
    const list = splitsByExpense.get(eid) ?? [];
    const uid = s.userId.toString();
    list.push({
      userId: uid,
      userName: memberNameMap.get(uid) || "Member",
      amountMinor: s.amountMinor,
      percentage: s.percentage,
    });
    splitsByExpense.set(eid, list);
  }

  const excludedSet = new Set(
    (trip.poolExcludedMemberIds ?? []).map((id) => id.toString())
  );
  const allMemberIds = memberList.map((m) => m.userId);
  const selectedPoolIds = allMemberIds.filter((id) => !excludedSet.has(id));
  const poolIncludedMemberIds =
    selectedPoolIds.length > 0 ? selectedPoolIds : allMemberIds;

  // Primary trip currency expenses & settlements for settlement calculator
  const primaryExpenses = expenses.filter((e) => e.currency === trip.currency);
  const primarySettlements = settlements.filter((s) => s.currency === trip.currency);

  const getScope = (e: { expenseScope?: ExpenseScope }): ExpenseScope =>
    e.expenseScope ?? "shared_pool";

  const sharedPoolExpenses = primaryExpenses.filter(
    (e) => getScope(e) === "shared_pool"
  );
  const specificExpenses = primaryExpenses.filter(
    (e) => getScope(e) === "specific"
  );
  const personalExpenses = primaryExpenses.filter(
    (e) => getScope(e) === "personal"
  );

  const sharedPoolTotalMinor = sharedPoolExpenses.reduce(
    (acc, e) => acc + e.amountMinor,
    0
  );
  const personalTotalMinor = personalExpenses.reduce(
    (acc, e) => acc + e.amountMinor,
    0
  );

  const poolShares =
    sharedPoolTotalMinor > 0 && poolIncludedMemberIds.length > 0
      ? calculateEqualSplit(sharedPoolTotalMinor, poolIncludedMemberIds)
      : [];

  const ledgerEntries = [
    ...sharedPoolExpenses.map((e, idx) => {
      const payer = e.paidBy as unknown as { _id: mongoose.Types.ObjectId };
      return {
        currency: e.currency,
        paidBy: payer._id.toString(),
        amountMinor: e.amountMinor,
        splits: idx === 0 ? poolShares : [],
      };
    }),
    ...specificExpenses.map((e) => {
      const payer = e.paidBy as unknown as { _id: mongoose.Types.ObjectId };
      return {
        currency: e.currency,
        paidBy: payer._id.toString(),
        amountMinor: e.amountMinor,
        splits: (splitsByExpense.get(e._id.toString()) ?? []).map((sp) => ({
          userId: sp.userId,
          amountMinor: sp.amountMinor,
        })),
      };
    }),
  ];

  const { balances, suggestions } = calculateBalancesAndSettlements(
    allMemberIds,
    ledgerEntries,
    primarySettlements.map((s) => {
      const from = s.fromUserId as unknown as { _id: mongoose.Types.ObjectId };
      const to = s.toUserId as unknown as { _id: mongoose.Types.ObjectId };
      return {
        currency: s.currency,
        fromUserId: from._id.toString(),
        toUserId: to._id.toString(),
        amountMinor: s.amountMinor,
      };
    }),
    trip.currency
  );

  const totalSpentMinor =
    sharedPoolTotalMinor +
    specificExpenses.reduce((acc, e) => acc + e.amountMinor, 0);
  const totalMealEstimateMinor = meals.reduce(
    (acc, m) => acc + m.estimatedCostMinor,
    0
  );

  const categoryTotalsMap = new Map<string, number>();
  for (const e of [...sharedPoolExpenses, ...specificExpenses]) {
    categoryTotalsMap.set(
      e.category,
      (categoryTotalsMap.get(e.category) ?? 0) + e.amountMinor
    );
  }

  return {
    tripCurrency: trip.currency,
    estimatedBudgetMinor: trip.estimatedBudgetMinor,
    totalSpentMinor,
    sharedPoolTotalMinor,
    personalTotalMinor,
    poolIncludedMemberIds,
    totalMealEstimateMinor,
    remainingBudgetMinor: trip.estimatedBudgetMinor - totalSpentMinor,
    members: memberList,
    categoryTotals: Array.from(categoryTotalsMap.entries()).map(
      ([category, amountMinor]) => ({
        category,
        amountMinor,
      })
    ),
    balances: balances.map((b) => ({
      ...b,
      name: memberNameMap.get(b.userId) || "Member",
    })),
    suggestions: suggestions.map((s) => ({
      ...s,
      fromName: memberNameMap.get(s.fromUserId) || "Member",
      toName: memberNameMap.get(s.toUserId) || "Member",
    })),
    expenses: expenses.map((e) => {
      const payer = e.paidBy as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      return {
        id: e._id.toString(),
        title: e.title,
        description: e.description,
        amountMinor: e.amountMinor,
        currency: e.currency,
        paidBy: { id: payer._id.toString(), name: payer.name },
        expenseDate: e.expenseDate.toISOString(),
        category: e.category,
        expenseScope: getScope(e),
        splitMethod: e.splitMethod,
        receiptUrl: e.receiptUrl,
        notes: e.notes,
        createdBy: e.createdBy.toString(),
        splits:
          getScope(e) === "specific"
            ? (splitsByExpense.get(e._id.toString()) ?? [])
            : [],
      };
    }),
    settlements: settlements.map((s) => {
      const from = s.fromUserId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      const to = s.toUserId as unknown as {
        _id: mongoose.Types.ObjectId;
        name: string;
      };
      return {
        id: s._id.toString(),
        fromUser: { id: from._id.toString(), name: from.name },
        toUser: { id: to._id.toString(), name: to.name },
        amountMinor: s.amountMinor,
        currency: s.currency,
        note: s.note,
        settledAt: s.settledAt.toISOString(),
      };
    }),
  };
}

export async function createExpense(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  await requireTripAccess(tripId, userId, "member");
  const parsed = expenseCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid expense data");
  }

  const data = parsed.data;
  const amountMinor = parseToMinorUnits(data.amount);
  if (amountMinor <= 0) {
    throw new Error("Expense amount must be greater than zero");
  }

  // Verify payer and all participants belong to this trip
  const tripMembers = await TripMember.find({ tripId }).select("userId").lean();
  const memberSet = new Set(tripMembers.map((m) => m.userId.toString()));

  if (!memberSet.has(data.paidBy)) {
    throw new Error("Payer must be a member of this trip");
  }

  const uniqueParticipants = Array.from(new Set(data.participantIds));
  for (const pid of uniqueParticipants) {
    if (!memberSet.has(pid)) {
      throw new Error("All split participants must be trip members");
    }
  }

  const effectiveScope: ExpenseScope =
    data.expenseScope ??
    (data.splitMethod === "custom" ||
    data.splitMethod === "percentage" ||
    (uniqueParticipants.length > 0 && uniqueParticipants.length < memberSet.size)
      ? "specific"
      : "shared_pool");

  let computedSplits: Array<{
    userId: string;
    amountMinor: number;
    percentage?: number;
  }> = [];

  if (effectiveScope === "specific") {
    if (uniqueParticipants.length === 0) {
      throw new Error("Select at least one participant for a specific split");
    }
    if (data.splitMethod === "equal" || data.splitMethod === "payer_shared") {
      computedSplits = calculateEqualSplit(amountMinor, uniqueParticipants);
    } else if (data.splitMethod === "custom") {
      const customInput = (data.customSplits ?? [])
        .filter((s) => uniqueParticipants.includes(s.userId))
        .map((s) => ({
          userId: s.userId,
          amountMinor: parseToMinorUnits(s.amount || "0"),
        }));
      computedSplits = validateCustomSplit(amountMinor, customInput);
    } else {
      const pctInput = (data.percentageSplits ?? []).filter((s) =>
        uniqueParticipants.includes(s.userId)
      );
      computedSplits = calculatePercentageSplit(amountMinor, pctInput);
    }
  }

  const expenseId = await withOptionalTransaction(async (session) => {
    const [expense] = await Expense.create(
      [
        {
          tripId,
          title: data.title,
          description: data.description,
          amountMinor,
          currency: data.currency,
          paidBy: data.paidBy,
          expenseDate: parseDateOnly(data.expenseDate),
          category: data.category,
          expenseScope: effectiveScope,
          splitMethod: effectiveScope === "specific" ? data.splitMethod : "equal",
          receiptFileId: data.receiptFileId || undefined,
          receiptUrl: data.receiptUrl || undefined,
          notes: data.notes,
          linkedShoppingItemIds: data.linkedShoppingItemIds,
          linkedMealIds: data.linkedMealIds,
          createdBy: userId,
        },
      ],
      session ? { session } : undefined
    );

    if (computedSplits.length > 0) {
      await ExpenseSplit.insertMany(
        computedSplits.map((s) => ({
          tripId,
          expenseId: expense._id,
          userId: s.userId,
          amountMinor: s.amountMinor,
          percentage: s.percentage,
        })),
        session ? { session } : {}
      );
    }

    if (data.receiptFileId) {
      await FileModel.updateOne(
        { _id: data.receiptFileId, tripId },
        {
          $set: {
            linkedEntityType: "expense",
            linkedEntityId: expense._id,
          },
        },
        session ? { session } : undefined
      );
    }

    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "expense_submitted",
      entityType: "expense",
      entityId: expense._id.toString(),
      description: `${userName} recorded expense "${expense.title}" (${(amountMinor / 100).toFixed(2)} ${data.currency})`,
      newValues: {
        title: expense.title,
        amountMinor,
        currency: data.currency,
        splitMethod: data.splitMethod,
      },
      session,
    });

    return expense._id.toString();
  });

  await notifyTripMembers({
    tripId,
    actorId: userId,
    type: "expense_submitted",
    title: "New Trip Expense",
    message: `${userName} added "${data.title}" (${(amountMinor / 100).toFixed(2)} ${data.currency}).`,
    link: `/trips/${tripId}/expenses`,
  });

  return { id: expenseId };
}

export async function deleteExpense(
  tripId: string,
  expenseId: string,
  userId: string,
  userName: string
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const expense = await Expense.findOne({ _id: expenseId, tripId });
  if (!expense) throw new Error("Expense not found");

  if (!canEditOrDeleteOwnResource(role, userId, expense.createdBy.toString())) {
    throw new AuthorizationError("Only the creator or admins can delete this expense", 403);
  }

  await withOptionalTransaction(async (session) => {
    await ExpenseSplit.deleteMany(
      { expenseId, tripId },
      session ? { session } : undefined
    );
    await Expense.deleteOne(
      { _id: expenseId, tripId },
      session ? { session } : undefined
    );
    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "expense_deleted",
      entityType: "expense",
      entityId: expenseId,
      description: `${userName} deleted expense "${expense.title}"`,
      previousValues: {
        title: expense.title,
        amountMinor: expense.amountMinor,
        currency: expense.currency,
      },
      session,
    });
  });

  return { ok: true };
}

export async function recordSettlement(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const { trip } = await requireTripAccess(tripId, userId, "member");
  const parsed = settlementCreateSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid settlement details");
  }

  const data = parsed.data;
  if (data.fromUserId === data.toUserId) {
    throw new Error("Sender and recipient must be different members");
  }
  if (data.currency !== trip.currency) {
    throw new Error(`Settlement currency must match trip currency (${trip.currency})`);
  }

  const amountMinor = parseToMinorUnits(data.amount);
  if (amountMinor <= 0) {
    throw new Error("Settlement amount must be greater than zero");
  }

  const [fromMember, toMember] = await Promise.all([
    TripMember.findOne({ tripId, userId: data.fromUserId }).lean(),
    TripMember.findOne({ tripId, userId: data.toUserId }).lean(),
  ]);
  if (!fromMember || !toMember) {
    throw new Error("Both members must belong to this trip");
  }

  const settlementId = await withOptionalTransaction(async (session) => {
    const [settlement] = await Settlement.create(
      [
        {
          tripId,
          fromUserId: data.fromUserId,
          toUserId: data.toUserId,
          amountMinor,
          currency: data.currency,
          note: data.note,
          settledAt: data.settledAt ? new Date(data.settledAt) : new Date(),
          createdBy: userId,
        },
      ],
      session ? { session } : undefined
    );

    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "settlement_recorded",
      entityType: "settlement",
      entityId: settlement._id.toString(),
      description: `${userName} recorded a settlement of ${(amountMinor / 100).toFixed(2)} ${data.currency}`,
      newValues: {
        fromUserId: data.fromUserId,
        toUserId: data.toUserId,
        amountMinor,
        currency: data.currency,
      },
      session,
    });

    return settlement._id.toString();
  });

  if (data.toUserId !== userId) {
    await createNotification({
      userId: data.toUserId,
      tripId,
      actorId: userId,
      type: "settlement_recorded",
      title: "Settlement Recorded",
      message: `${userName} recorded a settlement of ${(amountMinor / 100).toFixed(2)} ${data.currency}.`,
      link: `/trips/${tripId}/expenses`,
    });
  }

  return { id: settlementId };
}

export async function updateTripPoolMembers(
  tripId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const { trip } = await requireTripAccess(tripId, userId, "member");
  const parsed = updatePoolMembersSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error(parsed.error.issues[0]?.message || "Invalid member selection");
  }

  const members = await TripMember.find({ tripId }).select("userId").lean();
  const validIds = new Set(members.map((m) => m.userId.toString()));
  const includedSet = new Set(
    parsed.data.includedMemberIds.filter((id) => validIds.has(id))
  );

  if (includedSet.size === 0) {
    throw new Error("Select at least one trip member to split shared expenses");
  }

  const excludedIds = Array.from(validIds)
    .filter((id) => !includedSet.has(id))
    .map((id) => new mongoose.Types.ObjectId(id));

  trip.poolExcludedMemberIds = excludedIds;
  await trip.save();

  await recordAuditLog({
    tripId,
    actorId: userId,
    actorNameSnapshot: userName,
    actionType: "pool_members_updated",
    entityType: "trip",
    entityId: tripId,
    description: `${userName} updated shared expense split members (${includedSet.size} of ${validIds.size} selected)`,
    metadata: {
      includedCount: includedSet.size,
      totalCount: validIds.size,
    },
  });

  return {
    includedMemberIds: Array.from(includedSet),
  };
}

export async function updateExpenseScope(
  tripId: string,
  expenseId: string,
  userId: string,
  userName: string,
  rawInput: unknown
) {
  const { role } = await requireTripAccess(tripId, userId, "member");
  const expense = await Expense.findOne({ _id: expenseId, tripId });
  if (!expense) throw new Error("Expense not found");

  if (!canEditOrDeleteOwnResource(role, userId, expense.createdBy.toString())) {
    throw new AuthorizationError(
      "Only the creator or admins can update this expense",
      403
    );
  }

  const parsed = updateExpenseScopeSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new Error("Invalid expense type");
  }

  const previousScope = expense.expenseScope ?? "shared_pool";
  expense.expenseScope = parsed.data.expenseScope;
  expense.splitMethod = "equal";

  await withOptionalTransaction(async (session) => {
    await expense.save(session ? { session } : undefined);
    await ExpenseSplit.deleteMany(
      { expenseId, tripId },
      session ? { session } : undefined
    );
    await recordAuditLog({
      tripId,
      actorId: userId,
      actorNameSnapshot: userName,
      actionType: "expense_scope_updated",
      entityType: "expense",
      entityId: expenseId,
      description: `${userName} changed "${expense.title}" from ${previousScope} to ${parsed.data.expenseScope}`,
      previousValues: { expenseScope: previousScope },
      newValues: { expenseScope: parsed.data.expenseScope },
      session,
    });
  });

  return { ok: true };
}
