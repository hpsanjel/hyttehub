"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Backpack, Plus, Check, Trash2, Loader2 } from "lucide-react";
import type { TripRole } from "@/constants";
import {
  createTaskAction,
  deleteTaskAction,
  togglePackingAction,
} from "@/actions/operations";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";

interface PackingItemDTO {
  id: string;
  title: string;
  description: string;
  assignedTo: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  packed: boolean;
  quantity: number;
}

export function PackingClient({
  tripId,
  currentUserId,
  role,
  members,
  items,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  members: Array<{ userId: string; name: string }>;
  items: PackingItemDTO[];
}) {
  const router = useRouter();
  const canEdit = canParticipate(role);

  const [title, setTitle] = React.useState("");
  const [quantity, setQuantity] = React.useState("1");
  const [assignedTo, setAssignedTo] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      const res = await createTaskAction(tripId, {
        title,
        assignedTo,
        quantity: Number(quantity) || 1,
        isPackingItem: true,
        category: "packing",
        priority: "medium",
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      setTitle("");
      setQuantity("1");
      toast.success("Added to packing checklist");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const packedCount = items.filter((i) => i.packed).length;
  const pct = items.length > 0 ? Math.round((packedCount / items.length) * 100) : 0;

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Shared Packing Checklist</h2>
        <p className="text-sm text-muted-foreground">
          {packedCount} of {items.length} essentials packed ({pct}%)
        </p>
        <div className="mt-2 h-2 w-full rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {canEdit ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add Packing Essential</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleAdd}
              className="grid gap-3 sm:grid-cols-[1fr_80px_180px_auto] items-end"
            >
              <div className="space-y-1">
                <Label htmlFor="pack-title">Item</Label>
                <Input
                  id="pack-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Bed linens, ski wax, board games..."
                  required
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pack-qty">Qty</Label>
                <Input
                  id="pack-qty"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="pack-who">Who brings it</Label>
                <Select
                  id="pack-who"
                  value={assignedTo}
                  onChange={(e) => setAssignedTo(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Add
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {items.length === 0 ? (
        <EmptyState
          icon={Backpack}
          title="Packing checklist is empty"
          description="List cabin essentials like towels, chargers, firewood, and games so nothing is forgotten."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0 sm:px-6">
            {items.map((item) => {
              const canDelete = canEditOrDeleteOwnResource(
                role,
                currentUserId,
                item.createdBy.id
              );
              return (
                <div
                  key={item.id}
                  className="py-3.5 px-4 sm:px-0 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={async () => {
                      await togglePackingAction(tripId, item.id, !item.packed);
                      router.refresh();
                    }}
                    className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                  >
                    <span
                      className={`h-6 w-6 rounded-md border flex items-center justify-center shrink-0 ${
                        item.packed
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-input bg-card"
                      }`}
                    >
                      {item.packed ? <Check className="h-4 w-4" /> : null}
                    </span>
                    <div className={item.packed ? "line-through opacity-60" : ""}>
                      <span className="font-medium text-sm">
                        {item.title}
                        {item.quantity > 1 ? ` (×${item.quantity})` : ""}
                      </span>
                      {item.assignedTo ? (
                        <Badge variant="outline" className="ml-2 text-[11px]">
                          {item.assignedTo.name}
                        </Badge>
                      ) : null}
                    </div>
                  </button>

                  {canDelete ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={async () => {
                        await deleteTaskAction(tripId, item.id);
                        toast.success("Item removed");
                        router.refresh();
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
