"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Wallet,
  Plus,
  ArrowRight,
  Trash2,
  Receipt,
  CheckCircle2,
  Loader2,
  ExternalLink,
  Users,
  UserCheck,
  Repeat,
} from "lucide-react";
import {
  EXPENSE_CATEGORIES,
  SPLIT_METHODS,
  SUPPORTED_CURRENCIES,
  type ExpenseCategory,
  type ExpenseScope,
  type SplitMethod,
  type TripRole,
} from "@/constants";
import {
  createExpenseAction,
  deleteExpenseAction,
  recordSettlementAction,
  updateExpenseScopeAction,
  updateTripPoolMembersAction,
} from "@/actions/finance";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatDateOnly } from "@/lib/utils/dates";
import { formatCurrency, formatMinorToMajorString } from "@/lib/utils/money";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";

interface WorkspaceData {
  tripCurrency: string;
  estimatedBudgetMinor: number;
  totalSpentMinor: number;
  sharedPoolTotalMinor: number;
  personalTotalMinor: number;
  poolIncludedMemberIds: string[];
  totalMealEstimateMinor: number;
  remainingBudgetMinor: number;
  members: Array<{ userId: string; name: string }>;
  categoryTotals: Array<{ category: string; amountMinor: number }>;
  balances: Array<{
    userId: string;
    name: string;
    paidMinor: number;
    owedMinor: number;
    settledPaidMinor: number;
    settledReceivedMinor: number;
    netBalanceMinor: number;
  }>;
  suggestions: Array<{
    fromUserId: string;
    toUserId: string;
    fromName: string;
    toName: string;
    amountMinor: number;
  }>;
  expenses: Array<{
    id: string;
    title: string;
    description: string;
    amountMinor: number;
    currency: string;
    paidBy: { id: string; name: string };
    expenseDate: string;
    category: ExpenseCategory;
    expenseScope: ExpenseScope;
    splitMethod: SplitMethod;
    receiptUrl?: string;
    notes: string;
    createdBy: string;
    splits: Array<{
      userId: string;
      userName: string;
      amountMinor: number;
      percentage?: number;
    }>;
  }>;
  settlements: Array<{
    id: string;
    fromUser: { id: string; name: string };
    toUser: { id: string; name: string };
    amountMinor: number;
    currency: string;
    note: string;
    settledAt: string;
  }>;
}

const CHART_COLORS = ["#244B3C", "#4C7D67", "#D8A66A", "#68736C", "#8EA898", "#355E4B"];

export function ExpensesClient({
  tripId,
  currentUserId,
  role,
  data,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  data: WorkspaceData;
}) {
  const router = useRouter();
  const canEdit = canParticipate(role);

  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [memberFilter, setMemberFilter] = React.useState("all");

  // Add Expense Modal
  const [expenseOpen, setExpenseOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [currency, setCurrency] = React.useState(data.tripCurrency);
  const [paidBy, setPaidBy] = React.useState(currentUserId);
  const [expenseDate, setExpenseDate] = React.useState(
    new Date().toISOString().slice(0, 10)
  );
  const [category, setCategory] = React.useState<ExpenseCategory>("food");
  const [expenseScope, setExpenseScope] =
    React.useState<ExpenseScope>("shared_pool");
  const [splitMethod, setSplitMethod] = React.useState<SplitMethod>("equal");
  const [participantIds, setParticipantIds] = React.useState<string[]>(
    data.members.map((m) => m.userId)
  );
  const [savingPoolMembers, setSavingPoolMembers] = React.useState(false);
  const [updatingScopeId, setUpdatingScopeId] = React.useState<string | null>(null);
  const [customAmounts, setCustomAmounts] = React.useState<Record<string, string>>({});
  const [percentages, setPercentages] = React.useState<Record<string, string>>({});
  const [receiptUrl, setReceiptUrl] = React.useState("");
  const [receiptFileId, setReceiptFileId] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Settlement Modal
  const [settleOpen, setSettleOpen] = React.useState(false);
  const [fromUserId, setFromUserId] = React.useState(currentUserId);
  const [toUserId, setToUserId] = React.useState(
    data.members.find((m) => m.userId !== currentUserId)?.userId || ""
  );
  const [settleAmount, setSettleAmount] = React.useState("");
  const [settleNote, setSettleNote] = React.useState("");

  function toggleParticipant(uid: string) {
    setParticipantIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  }

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createExpenseAction(tripId, {
        title,
        amount,
        currency,
        paidBy,
        expenseDate,
        category,
        expenseScope,
        splitMethod: expenseScope === "specific" ? splitMethod : "equal",
        participantIds: expenseScope === "specific" ? participantIds : [],
        customSplits:
          expenseScope === "specific"
            ? participantIds.map((uid) => ({
                userId: uid,
                amount: customAmounts[uid] || "0",
              }))
            : undefined,
        percentageSplits:
          expenseScope === "specific"
            ? participantIds.map((uid) => ({
                userId: uid,
                percentage: Number(percentages[uid] || 0),
              }))
            : undefined,
        receiptFileId,
        receiptUrl,
        notes,
      });

      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Expense recorded!");
      setExpenseOpen(false);
      setTitle("");
      setAmount("");
      setExpenseScope("shared_pool");
      setReceiptUrl("");
      setReceiptFileId("");
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecordSettlement(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await recordSettlementAction(tripId, {
        fromUserId,
        toUserId,
        amount: settleAmount,
        currency: data.tripCurrency,
        note: settleNote,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Settlement recorded!");
      setSettleOpen(false);
      setSettleAmount("");
      setSettleNote("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const chartData = data.categoryTotals.map((c) => ({
    name: formatLabel(c.category),
    amount: Number((c.amountMinor / 100).toFixed(2)),
  }));

  const filteredExpenses = data.expenses
    .filter((e) => (categoryFilter === "all" ? true : e.category === categoryFilter))
    .filter((e) => (memberFilter === "all" ? true : e.paidBy.id === memberFilter));

  const poolCount = data.poolIncludedMemberIds.length;
  const perPoolShareMinor =
    poolCount > 0 ? Math.round(data.sharedPoolTotalMinor / poolCount) : 0;
  const excludedPaidMemberExists = data.balances.some(
    (b) =>
      !data.poolIncludedMemberIds.includes(b.userId) && b.paidMinor > 0
  );

  async function handleTogglePoolMember(userId: string) {
    if (!canEdit || savingPoolMembers) return;
    const isIncluded = data.poolIncludedMemberIds.includes(userId);
    const nextIds = isIncluded
      ? data.poolIncludedMemberIds.filter((id) => id !== userId)
      : [...data.poolIncludedMemberIds, userId];

    if (nextIds.length === 0) {
      toast.error("At least one member must remain in the shared split");
      return;
    }

    setSavingPoolMembers(true);
    try {
      const res = await updateTripPoolMembersAction(tripId, nextIds);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Shared split members updated");
      router.refresh();
    } finally {
      setSavingPoolMembers(false);
    }
  }

  async function handleSelectAllPoolMembers() {
    if (!canEdit || savingPoolMembers) return;
    setSavingPoolMembers(true);
    try {
      const res = await updateTripPoolMembersAction(
        tripId,
        data.members.map((m) => m.userId)
      );
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("All members included in shared split");
      router.refresh();
    } finally {
      setSavingPoolMembers(false);
    }
  }

  async function handleToggleExpenseScope(
    expenseId: string,
    currentScope: ExpenseScope
  ) {
    const nextScope: "shared_pool" | "personal" =
      currentScope === "personal" ? "shared_pool" : "personal";
    setUpdatingScopeId(expenseId);
    try {
      const res = await updateExpenseScopeAction(tripId, expenseId, nextScope);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        nextScope === "personal"
          ? "Marked as personal (excluded from split)"
          : "Moved to shared trip pool"
      );
      router.refresh();
    } finally {
      setUpdatingScopeId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Budget &amp; Expenses</h2>
          <p className="text-sm text-muted-foreground">
            Decimal-safe tracking in {data.tripCurrency} with exact split calculations and
            settlement suggestions.
          </p>
        </div>

        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setSettleOpen(true)}>
              <CheckCircle2 className="h-4 w-4" />
              Record Settlement
            </Button>
            <Button onClick={() => setExpenseOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Expense
            </Button>
          </div>
        ) : null}
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Estimated Budget</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(data.estimatedBudgetMinor, data.tripCurrency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Shared Trip Spending</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(data.totalSpentMinor, data.tripCurrency)}
            </p>
            {data.personalTotalMinor > 0 ? (
              <p className="text-[11px] text-muted-foreground mt-1">
                + {formatCurrency(data.personalTotalMinor, data.tripCurrency)} personal (not split)
              </p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Remaining Budget</p>
            <p
              className={`text-xl font-bold mt-1 ${
                data.remainingBudgetMinor < 0 ? "text-destructive" : "text-primary"
              }`}
            >
              {formatCurrency(data.remainingBudgetMinor, data.tripCurrency)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Planned Meals Estimate</p>
            <p className="text-xl font-bold mt-1">
              {formatCurrency(data.totalMealEstimateMinor, data.tripCurrency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Balances & Settlement Suggestions + Category Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Member Balances ({data.tripCurrency})</CardTitle>
            <CardDescription>
              Net balance = paid - owed + settlements paid - settlements received
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* End-of-Trip Shared Pool Selector */}
            <div className="rounded-xl border border-primary/20 bg-secondary/35 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-primary" />
                    Shared Trip Pool ({poolCount} of {data.members.length} paying shares)
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Pool total{" "}
                    <strong className="text-foreground">
                      {formatCurrency(data.sharedPoolTotalMinor, data.tripCurrency)}
                    </strong>
                    {poolCount > 0 ? (
                      <>
                        {" "}
                        ·{" "}
                        <strong className="text-primary">
                          ~{formatCurrency(perPoolShareMinor, data.tripCurrency)}
                        </strong>{" "}
                        / selected member
                      </>
                    ) : null}
                  </p>
                </div>
                {canEdit && poolCount < data.members.length ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    disabled={savingPoolMembers}
                    onClick={handleSelectAllPoolMembers}
                  >
                    <UserCheck className="h-3.5 w-3.5" />
                    Select all
                  </Button>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {data.members.map((m) => {
                  const selected = data.poolIncludedMemberIds.includes(m.userId);
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      disabled={!canEdit || savingPoolMembers}
                      onClick={() => void handleTogglePoolMember(m.userId)}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-card text-muted-foreground hover:text-foreground"
                      } ${canEdit ? "cursor-pointer" : "cursor-default"}`}
                    >
                      <span>{m.name}</span>
                      <span className="opacity-75">{selected ? "1×" : "0×"}</span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-muted-foreground">
                Everyone is selected by default. Uncheck duplicate family members so shared
                expenses split only among paying shares.
                {excludedPaidMemberExists
                  ? " Unchecked members still retain credit for shared receipts they paid."
                  : ""}
              </p>
            </div>

            {data.balances.map((b) => (
              <div
                key={b.userId}
                className="flex items-center justify-between rounded-xl border border-border p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{b.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Paid {formatCurrency(b.paidMinor, data.tripCurrency)} · Share{" "}
                    {formatCurrency(b.owedMinor, data.tripCurrency)}
                  </p>
                </div>
                <Badge
                  variant={
                    b.netBalanceMinor > 0
                      ? "success"
                      : b.netBalanceMinor < 0
                        ? "destructive"
                        : "muted"
                  }
                >
                  {b.netBalanceMinor >= 0 ? "+" : ""}
                  {formatCurrency(b.netBalanceMinor, data.tripCurrency)}
                </Badge>
              </div>
            ))}

            <div className="pt-3 border-t border-border space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Suggested Settlements
              </h4>
              {data.suggestions.length === 0 ? (
                <p className="text-xs text-muted-foreground">Everyone is settled up!</p>
              ) : (
                data.suggestions.map((s, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/40 p-3 text-sm"
                  >
                    <div className="flex items-center gap-1.5 font-medium">
                      <span>{s.fromName}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{s.toName}</span>
                      <span className="text-primary font-semibold ml-1">
                        {formatCurrency(s.amountMinor, data.tripCurrency)}
                      </span>
                    </div>
                    {canEdit ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFromUserId(s.fromUserId);
                          setToUserId(s.toUserId);
                          setSettleAmount(formatMinorToMajorString(s.amountMinor));
                          setSettleOpen(true);
                        }}
                      >
                        Settle
                      </Button>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Spending by Category</CardTitle>
          </CardHeader>
          <CardContent>
            {chartData.length === 0 ? (
              <p className="text-sm text-muted-foreground py-12 text-center">
                Add an expense to see category charts.
              </p>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} />
                    <Tooltip />
                    <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                      {chartData.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Expense History */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-base">Expense History</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 w-36 text-xs"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {formatLabel(c)}
                </option>
              ))}
            </Select>
            <Select
              value={memberFilter}
              onChange={(e) => setMemberFilter(e.target.value)}
              className="h-9 w-40 text-xs"
            >
              <option value="all">All payers</option>
              {data.members.map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                </option>
              ))}
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {filteredExpenses.length === 0 ? (
            <EmptyState
              icon={Wallet}
              title="No expenses recorded"
              description="Log cabin rental, groceries, fuel, or firewood expenses to split costs fairly."
            />
          ) : (
            <div className="divide-y divide-border">
              {filteredExpenses.map((exp) => {
                const canDelete = canEditOrDeleteOwnResource(
                  role,
                  currentUserId,
                  exp.createdBy
                );
                return (
                  <div
                    key={exp.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">{exp.title}</span>
                        <Badge variant="secondary">{formatLabel(exp.category)}</Badge>
                        {exp.expenseScope === "shared_pool" ? (
                          <Badge variant="success">Shared Pool</Badge>
                        ) : exp.expenseScope === "personal" ? (
                          <Badge variant="muted">Personal · Not split</Badge>
                        ) : (
                          <Badge variant="outline">
                            Specific · {formatLabel(exp.splitMethod)}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Paid by <strong className="text-foreground">{exp.paidBy.name}</strong>{" "}
                        on {formatDateOnly(exp.expenseDate)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {exp.expenseScope === "shared_pool"
                          ? "Included in the shared trip pool (split equally among selected members)."
                          : exp.expenseScope === "personal"
                            ? "Personal expense — excluded from group splitting."
                            : `Split: ${exp.splits
                                .map(
                                  (s) =>
                                    `${s.userName} (${formatCurrency(s.amountMinor, exp.currency)})`
                                )
                                .join(", ")}`}
                      </p>
                      {exp.receiptUrl ? (
                        <a
                          href={exp.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline pt-1"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          View Receipt
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-base font-bold">
                        {formatCurrency(exp.amountMinor, exp.currency)}
                      </span>
                      {canDelete && exp.expenseScope !== "specific" ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs"
                          disabled={updatingScopeId === exp.id}
                          onClick={() =>
                            void handleToggleExpenseScope(exp.id, exp.expenseScope)
                          }
                          title="Switch between Shared Pool and Personal"
                        >
                          <Repeat className="h-3 w-3" />
                          {exp.expenseScope === "personal" ? "Make Shared" : "Make Personal"}
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={async () => {
                            await deleteExpenseAction(tripId, exp.id);
                            toast.success("Expense removed");
                            router.refresh();
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Settlement History */}
      {data.settlements.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recorded Settlements</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {data.settlements.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between text-sm">
                <span>
                  <strong>{s.fromUser.name}</strong> paid{" "}
                  <strong>{s.toUser.name}</strong>
                  {s.note ? <span className="text-muted-foreground"> — {s.note}</span> : null}
                </span>
                <span className="font-semibold text-primary">
                  {formatCurrency(s.amountMinor, s.currency)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Add Expense Dialog */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Record Trip Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">Title</Label>
              <Input
                id="exp-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Groceries at Kiwi Hemsedal"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="exp-amt">Amount</Label>
                <Input
                  id="exp-amt"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="1250.00"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-curr">Currency</Label>
                <Select
                  id="exp-curr"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-date">Date</Label>
                <Input
                  id="exp-date"
                  type="date"
                  value={expenseDate}
                  onChange={(e) => setExpenseDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="exp-payer">Paid by</Label>
                <Select
                  id="exp-payer"
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                >
                  {data.members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="exp-cat">Category</Label>
                <Select
                  id="exp-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatLabel(c)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>How should this expense be treated?</Label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {
                    value: "shared_pool" as const,
                    title: "Shared Pool",
                    desc: "Split equally at end",
                  },
                  {
                    value: "personal" as const,
                    title: "Personal",
                    desc: "Not split (own item)",
                  },
                  {
                    value: "specific" as const,
                    title: "Specific",
                    desc: "Custom people/split",
                  },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setExpenseScope(opt.value)}
                    className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                      expenseScope === opt.value
                        ? "border-primary bg-secondary text-foreground"
                        : "border-border bg-card text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <p className="text-xs font-semibold">{opt.title}</p>
                    <p className="text-[11px] leading-tight mt-0.5 opacity-85">
                      {opt.desc}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {expenseScope === "specific" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="exp-split">Split method</Label>
                  <Select
                    id="exp-split"
                    value={splitMethod}
                    onChange={(e) => setSplitMethod(e.target.value as SplitMethod)}
                  >
                    {SPLIT_METHODS.map((s) => (
                      <option key={s} value={s}>
                        {formatLabel(s)}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Participants</Label>
                  <div className="space-y-2 rounded-xl border border-border p-3">
                    {data.members.map((m) => {
                      const checked = participantIds.includes(m.userId);
                      return (
                        <div
                          key={m.userId}
                          className="flex items-center justify-between gap-2 text-sm"
                        >
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleParticipant(m.userId)}
                              className="h-4 w-4 accent-primary"
                            />
                            <span>{m.name}</span>
                          </label>
                          {checked && splitMethod === "custom" ? (
                            <Input
                              className="w-28 h-8 text-xs"
                              placeholder="0.00"
                              value={customAmounts[m.userId] || ""}
                              onChange={(e) =>
                                setCustomAmounts((prev) => ({
                                  ...prev,
                                  [m.userId]: e.target.value,
                                }))
                              }
                            />
                          ) : null}
                          {checked && splitMethod === "percentage" ? (
                            <div className="flex items-center gap-1">
                              <Input
                                className="w-20 h-8 text-xs"
                                type="number"
                                step="0.01"
                                placeholder="25"
                                value={percentages[m.userId] || ""}
                                onChange={(e) =>
                                  setPercentages((prev) => ({
                                    ...prev,
                                    [m.userId]: e.target.value,
                                  }))
                                }
                              />
                              <span className="text-xs text-muted-foreground">%</span>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : null}

            <div className="space-y-1.5">
              <Label>Receipt attachment (optional)</Label>
              <CloudinaryUploader
                tripId={tripId}
                category="receipt"
                accept="image/*,application/pdf"
                label="Upload receipt"
                currentUrl={receiptUrl}
                onUploaded={(f) => {
                  setReceiptUrl(f.url);
                  setReceiptFileId(f.fileId);
                }}
                onClear={() => {
                  setReceiptUrl("");
                  setReceiptFileId("");
                }}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setExpenseOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Settlement Dialog */}
      <Dialog open={settleOpen} onOpenChange={setSettleOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record Settlement</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleRecordSettlement} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settle-from">From (payer)</Label>
                <Select
                  id="settle-from"
                  value={fromUserId}
                  onChange={(e) => setFromUserId(e.target.value)}
                >
                  {data.members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="settle-to">To (recipient)</Label>
                <Select
                  id="settle-to"
                  value={toUserId}
                  onChange={(e) => setToUserId(e.target.value)}
                >
                  {data.members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settle-amt">Amount ({data.tripCurrency})</Label>
              <Input
                id="settle-amt"
                value={settleAmount}
                onChange={(e) => setSettleAmount(e.target.value)}
                placeholder="350.00"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settle-note">Note (e.g. Vipps transfer)</Label>
              <Input
                id="settle-note"
                value={settleNote}
                onChange={(e) => setSettleNote(e.target.value)}
                placeholder="Vipps settled"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setSettleOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Record Settlement
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
