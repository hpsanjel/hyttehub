"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ShoppingCart,
  Plus,
  Check,
  XCircle,
  Trash2,
  Receipt,
  Search,
  Loader2,
  Smartphone,
  ClipboardList,
} from "lucide-react";
import {
  SHOPPING_CATEGORIES,
  type ShoppingCategory,
  type ShoppingStatus,
  type TripRole,
} from "@/constants";
import {
  createExpenseFromShoppingAction,
  createShoppingItemAction,
  deleteShoppingItemAction,
  toggleShoppingItemAction,
} from "@/actions/food";
import { canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatCurrency } from "@/lib/utils/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";

export interface ShoppingItemDTO {
  id: string;
  name: string;
  description: string;
  category: ShoppingCategory;
  quantity: number;
  unit: string;
  estimatedPriceMinor: number;
  actualPriceMinor?: number;
  assignedTo: { id: string; name: string } | null;
  linkedMeal: { id: string; name: string } | null;
  status: ShoppingStatus;
  purchasedBy: { id: string; name: string } | null;
  store: string;
  notes: string;
  linkedExpenseId?: string;
}

export function ShoppingClient({
  tripId,
  role,
  currency,
  members,
  meals,
  items,
}: {
  tripId: string;
  role: TripRole;
  currency: string;
  members: Array<{ userId: string; name: string }>;
  meals: Array<{ id: string; name: string }>;
  items: ShoppingItemDTO[];
}) {
  const router = useRouter();
  const canEdit = canParticipate(role);

  const [mode, setMode] = React.useState<"planning" | "shopping">("planning");
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");

  // Quick-add / dialog state
  const [addOpen, setAddOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<ShoppingCategory>("vegetables");
  const [quantity, setQuantity] = React.useState("1");
  const [unit, setUnit] = React.useState("pcs");
  const [estimatedPrice, setEstimatedPrice] = React.useState("0");
  const [assignedTo, setAssignedTo] = React.useState("");
  const [linkedMealId, setLinkedMealId] = React.useState("");
  const [store, setStore] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  // Convert purchased items to expense dialog
  const [expenseOpen, setExpenseOpen] = React.useState(false);
  const [expenseTitle, setExpenseTitle] = React.useState("Rema 1000 / Kiwi Groceries");
  const [expenseTotal, setExpenseTotal] = React.useState("");
  const [selectedForExpense, setSelectedForExpense] = React.useState<string[]>([]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createShoppingItemAction(tripId, {
        name,
        category,
        quantity: Number(quantity) || 1,
        unit,
        estimatedPrice,
        assignedTo,
        linkedMealId,
        store,
        notes,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(
        "merged" in res && res.merged
          ? "Item quantity merged with existing entry"
          : "Added to shopping list"
      );
      setAddOpen(false);
      setName("");
      setNotes("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(item: ShoppingItemDTO, nextStatus: ShoppingStatus) {
    const res = await toggleShoppingItemAction(tripId, item.id, nextStatus);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createExpenseFromShoppingAction(
        tripId,
        selectedForExpense,
        expenseTitle,
        expenseTotal
      );
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Expense recorded and split equally!");
      setExpenseOpen(false);
      setSelectedForExpense([]);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const unbilledPurchased = items.filter(
    (i) => i.status === "purchased" && !i.linkedExpenseId
  );

  const filtered = items
    .filter((i) => (categoryFilter === "all" ? true : i.category === categoryFilter))
    .filter((i) => (statusFilter === "all" ? true : i.status === statusFilter))
    .filter((i) =>
      search.trim() ? i.name.toLowerCase().includes(search.toLowerCase()) : true
    );

  // Group by supermarket section
  const grouped = new Map<ShoppingCategory, ShoppingItemDTO[]>();
  for (const item of filtered) {
    const list = grouped.get(item.category) ?? [];
    list.push(item);
    grouped.set(item.category, list);
  }

  const totalEstimatedMinor = items.reduce(
    (acc, i) => acc + i.estimatedPriceMinor,
    0
  );
  const purchasedCount = items.filter((i) => i.status === "purchased").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Shopping List</h2>
          <p className="text-sm text-muted-foreground">
            {purchasedCount}/{items.length} items bought · Est.{" "}
            {formatCurrency(totalEstimatedMinor, currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setMode("planning")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                mode === "planning" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <ClipboardList className="h-3.5 w-3.5" /> Planning
            </button>
            <button
              type="button"
              onClick={() => setMode("shopping")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                mode === "shopping" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Shopping Mode
            </button>
          </div>

          {canEdit && unbilledPurchased.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedForExpense(unbilledPurchased.map((i) => i.id));
                const estSum = unbilledPurchased.reduce(
                  (acc, i) => acc + (i.actualPriceMinor ?? i.estimatedPriceMinor),
                  0
                );
                setExpenseTotal((estSum / 100).toFixed(2));
                setExpenseOpen(true);
              }}
            >
              <Receipt className="h-4 w-4" />
              Log Expense ({unbilledPurchased.length})
            </Button>
          ) : null}

          {canEdit ? (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Item
            </Button>
          ) : null}
        </div>
      </div>

      {/* Quick-add in Shopping Mode */}
      {mode === "shopping" && canEdit ? (
        <form
          onSubmit={handleAdd}
          className="flex gap-2 rounded-2xl border border-primary/30 bg-secondary/40 p-3"
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Quick-add item while in store..."
            className="h-11 text-base bg-card"
            required
          />
          <Button type="submit" size="lg" disabled={submitting}>
            <Plus className="h-5 w-5" /> Add
          </Button>
        </form>
      ) : null}

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search shopping list..."
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="all">All sections</option>
          {SHOPPING_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatLabel(c)}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="sm:w-40"
        >
          <option value="all">All statuses</option>
          <option value="pending">To buy</option>
          <option value="purchased">Purchased</option>
          <option value="unavailable">Unavailable</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ShoppingCart}
          title="Shopping list is empty"
          description="Add groceries and cabin supplies manually or sync ingredients directly from your Meal Planner."
        />
      ) : mode === "shopping" ? (
        /* Mobile-first Shopping Mode grouped by supermarket section */
        <div className="space-y-5">
          {Array.from(grouped.entries()).map(([cat, catItems]) => (
            <Card key={cat}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm uppercase tracking-wider text-primary">
                  {formatLabel(cat)} ({catItems.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {catItems.map((item) => {
                  const isPurchased = item.status === "purchased";
                  return (
                    <div
                      key={item.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() =>
                          handleStatusChange(
                            item,
                            isPurchased ? "pending" : "purchased"
                          )
                        }
                        className="flex items-center gap-3.5 text-left flex-1 cursor-pointer"
                      >
                        <span
                          className={`h-7 w-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                            isPurchased
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-input bg-card"
                          }`}
                        >
                          {isPurchased ? <Check className="h-4 w-4" /> : null}
                        </span>
                        <div className={isPurchased ? "line-through opacity-60" : ""}>
                          <p className="text-base font-medium">
                            {item.name}{" "}
                            <span className="text-sm text-muted-foreground font-normal">
                              ({item.quantity} {item.unit})
                            </span>
                          </p>
                          {item.store || item.notes ? (
                            <p className="text-xs text-muted-foreground">
                              {[item.store, item.notes].filter(Boolean).join(" · ")}
                            </p>
                          ) : null}
                        </div>
                      </button>

                      {canEdit && !isPurchased ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          title="Mark unavailable"
                          onClick={() =>
                            handleStatusChange(
                              item,
                              item.status === "unavailable" ? "pending" : "unavailable"
                            )
                          }
                        >
                          <XCircle
                            className={`h-5 w-5 ${
                              item.status === "unavailable"
                                ? "text-amber-600"
                                : "text-muted-foreground"
                            }`}
                          />
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        /* Planning View */
        <div className="space-y-4">
          {Array.from(grouped.entries()).map(([cat, catItems]) => (
            <Card key={cat}>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{formatLabel(cat)}</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {catItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-medium text-sm ${
                            item.status === "purchased" ? "line-through opacity-60" : ""
                          }`}
                        >
                          {item.name} — {item.quantity} {item.unit}
                        </span>
                        <Badge
                          variant={
                            item.status === "purchased"
                              ? "success"
                              : item.status === "unavailable"
                                ? "warning"
                                : "outline"
                          }
                          className="capitalize text-[11px]"
                        >
                          {item.status}
                        </Badge>
                        {item.linkedExpenseId ? (
                          <Badge variant="secondary" className="text-[11px]">
                            Billed
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Est. {formatCurrency(item.estimatedPriceMinor, currency)}
                        {item.assignedTo ? ` · Assigned to ${item.assignedTo.name}` : ""}
                        {item.linkedMeal ? ` · Meal: ${item.linkedMeal.name}` : ""}
                        {item.store ? ` · Store: ${item.store}` : ""}
                      </p>
                    </div>

                    {canEdit ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant={item.status === "purchased" ? "secondary" : "outline"}
                          onClick={() =>
                            handleStatusChange(
                              item,
                              item.status === "purchased" ? "pending" : "purchased"
                            )
                          }
                        >
                          <Check className="h-3.5 w-3.5" />
                          {item.status === "purchased" ? "Bought" : "Mark Bought"}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={async () => {
                            await deleteShoppingItemAction(tripId, item.id);
                            toast.success("Item deleted");
                            router.refresh();
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Item Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Shopping Item</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="item-name">Item name</Label>
              <Input
                id="item-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Brunost / Jarlsberg cheese"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="item-cat">Section</Label>
                <Select
                  id="item-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ShoppingCategory)}
                >
                  {SHOPPING_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatLabel(c)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-qty">Quantity</Label>
                <Input
                  id="item-qty"
                  type="number"
                  step="0.1"
                  min="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-unit">Unit</Label>
                <Input
                  id="item-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="item-price">Est. price ({currency})</Label>
                <Input
                  id="item-price"
                  value={estimatedPrice}
                  onChange={(e) => setEstimatedPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-store">Store (optional)</Label>
                <Input
                  id="item-store"
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                  placeholder="Kiwi / Rema 1000"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="item-assignee">Assigned buyer</Label>
                <Select
                  id="item-assignee"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  <option value="">Anyone</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-meal">Linked meal (optional)</Label>
                <Select
                  id="item-meal"
                  value={linkedMealId}
                  onChange={(e) => setLinkedMealId(e.target.value)}
                >
                  <option value="">None</option>
                  {meals.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="item-notes">Notes</Label>
              <Input
                id="item-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Lactose-free preferred"
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Add Item
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Convert Purchased Items to Expense Dialog */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Expense from Purchased Items</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="exp-title">Expense title</Label>
              <Input
                id="exp-title"
                value={expenseTitle}
                onChange={(e) => setExpenseTitle(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exp-total">Total receipt amount ({currency})</Label>
              <Input
                id="exp-total"
                value={expenseTotal}
                onChange={(e) => setExpenseTotal(e.target.value)}
                required
              />
            </div>
            <p className="text-xs text-muted-foreground">
              This will create an expense paid by you, split equally across all trip
              members, and link {selectedForExpense.length} purchased items.
            </p>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setExpenseOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Create Expense
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
