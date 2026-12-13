"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckSquare,
  Plus,
  Trash2,
  MessageSquare,
  Loader2,
  LayoutGrid,
  List,
} from "lucide-react";
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
  type TripRole,
} from "@/constants";
import {
  createTaskAction,
  deleteTaskAction,
  reassignTaskAction,
  updateTaskStatusAction,
} from "@/actions/operations";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatDateOnly } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { CommentThread } from "@/components/shared/comment-thread";

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  assignedTo: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  dueDate?: string;
  priority: TaskPriority;
  status: TaskStatus;
  category: TaskCategory;
}

const PRIORITY_BADGE: Record<TaskPriority, "muted" | "secondary" | "warning" | "destructive"> = {
  low: "muted",
  medium: "secondary",
  high: "warning",
  urgent: "destructive",
};

export function TasksClient({
  tripId,
  currentUserId,
  role,
  timezone,
  members,
  tasks,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  members: Array<{ userId: string; name: string }>;
  tasks: TaskDTO[];
}) {
  const router = useRouter();
  const canEdit = canParticipate(role);

  const [view, setView] = React.useState<"kanban" | "list">("kanban");
  const [onlyMine, setOnlyMine] = React.useState(false);
  const [priorityFilter, setPriorityFilter] = React.useState("all");
  const [expandedComments, setExpandedComments] = React.useState<string | null>(null);

  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [assignedTo, setAssignedTo] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [category, setCategory] = React.useState<TaskCategory>("general");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createTaskAction(tripId, {
        title,
        description,
        assignedTo,
        dueDate,
        priority,
        category,
        isPackingItem: false,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Task created!");
      setOpen(false);
      setTitle("");
      setDescription("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  const filtered = tasks
    .filter((t) => (onlyMine ? t.assignedTo?.id === currentUserId : true))
    .filter((t) => (priorityFilter === "all" ? true : t.priority === priorityFilter));

  const renderTaskCard = (task: TaskDTO) => {
    const canDelete = canEditOrDeleteOwnResource(
      role,
      currentUserId,
      task.createdBy.id
    );
    const commentsOpen = expandedComments === task.id;

    return (
      <Card key={task.id} className="shadow-xs">
        <CardContent className="p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant={PRIORITY_BADGE[task.priority]} className="capitalize text-[10px]">
                  {task.priority}
                </Badge>
                <Badge variant="outline" className="text-[10px]">
                  {formatLabel(task.category)}
                </Badge>
              </div>
              <p className="font-semibold text-sm leading-snug">{task.title}</p>
            </div>
            {canDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await deleteTaskAction(tripId, task.id);
                  toast.success("Task deleted");
                  router.refresh();
                }}
                className="text-muted-foreground hover:text-destructive cursor-pointer"
                title="Delete task"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>

          {task.description ? (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {task.description}
            </p>
          ) : null}

          {task.dueDate ? (
            <p className="text-[11px] text-muted-foreground">
              Due {formatDateOnly(task.dueDate)}
            </p>
          ) : null}

          {canEdit ? (
            <div className="grid gap-1.5 pt-1">
              <Select
                value={task.status}
                onChange={async (e) => {
                  await updateTaskStatusAction(
                    tripId,
                    task.id,
                    e.target.value as TaskStatus
                  );
                  router.refresh();
                }}
                className="h-8 text-xs"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {formatLabel(s)}
                  </option>
                ))}
              </Select>
              <Select
                value={task.assignedTo?.id || ""}
                onChange={async (e) => {
                  await reassignTaskAction(tripId, task.id, e.target.value);
                  toast.success("Assignee updated");
                  router.refresh();
                }}
                className="h-8 text-xs"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.name}
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Assignee: {task.assignedTo?.name || "Unassigned"}
            </p>
          )}

          <button
            type="button"
            onClick={() => setExpandedComments(commentsOpen ? null : task.id)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-primary cursor-pointer"
          >
            <MessageSquare className="h-3 w-3" /> Comments
          </button>

          {commentsOpen ? (
            <CommentThread
              tripId={tripId}
              targetType="task"
              targetId={task.id}
              currentUserId={currentUserId}
              role={role}
              timezone={timezone}
            />
          ) : null}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Tasks &amp; Responsibilities</h2>
          <p className="text-sm text-muted-foreground">
            Coordinate bookings, firewood, cabin arrival prep, and cleanup.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setView("kanban")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer ${
                view === "kanban" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setView("list")}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer ${
                view === "list" ? "bg-card shadow-xs" : "text-muted-foreground"
              }`}
            >
              <List className="h-3.5 w-3.5" /> List
            </button>
          </div>

          {canEdit ? (
            <Button onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              New Task
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 text-xs font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={onlyMine}
            onChange={(e) => setOnlyMine(e.target.checked)}
            className="h-3.5 w-3.5 accent-primary"
          />
          Assigned to me
        </label>

        <Select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="h-9 w-40 text-xs"
        >
          <option value="all">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {formatLabel(p)}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks yet"
          description="Create tasks for key pickup, heating up the hytte, or post-trip cleaning."
        />
      ) : view === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = filtered.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                className="rounded-2xl border border-border bg-muted/35 p-3 space-y-3"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {formatLabel(colStatus)}
                  </h3>
                  <Badge variant="outline">{colTasks.length}</Badge>
                </div>
                <div className="space-y-2.5">
                  {colTasks.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-4 text-center">
                      Empty
                    </p>
                  ) : (
                    colTasks.map(renderTaskCard)
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-3">{filtered.map(renderTaskCard)}</div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Task</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="task-title">Title</Label>
              <Input
                id="task-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Pick up cabin keys at Fjellservice"
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-assignee">Assign to</Label>
                <Select
                  id="task-assignee"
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
              <div className="space-y-1.5">
                <Label htmlFor="task-due">Due date</Label>
                <Input
                  id="task-due"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-prio">Priority</Label>
                <Select
                  id="task-prio"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                >
                  {TASK_PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {formatLabel(p)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-cat">Category</Label>
                <Select
                  id="task-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                >
                  {TASK_CATEGORIES.filter((c) => c !== "packing").map((c) => (
                    <option key={c} value={c}>
                      {formatLabel(c)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-desc">Description</Label>
              <Textarea
                id="task-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Create Task
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
