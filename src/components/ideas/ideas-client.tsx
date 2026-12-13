"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Lightbulb,
  Plus,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Trash2,
  Pencil,
  CheckSquare,
  UtensilsCrossed,
  Loader2,
  Search,
} from "lucide-react";
import {
  IDEA_CATEGORIES,
  IDEA_STATUSES,
  type IdeaCategory,
  type IdeaStatus,
  type TripRole,
} from "@/constants";
import {
  convertIdeaToMealAction,
  convertIdeaToTaskAction,
  createIdeaAction,
  deleteIdeaAction,
  reactAction,
  updateIdeaAction,
} from "@/actions/collaboration";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatTimestamp } from "@/lib/utils/dates";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";
import { CommentThread } from "@/components/shared/comment-thread";

export interface IdeaDTO {
  id: string;
  title: string;
  description: string;
  category: IdeaCategory;
  status: IdeaStatus;
  imageUrl?: string;
  likesCount: number;
  dislikesCount: number;
  commentsCount: number;
  myReaction: string | null;
  convertedEntityType?: "task" | "meal";
  author: { id: string; name: string; avatarUrl?: string };
  createdAt: string;
}

export function IdeasClient({
  tripId,
  tripStartDate,
  currentUserId,
  role,
  timezone,
  ideas,
}: {
  tripId: string;
  tripStartDate: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  ideas: IdeaDTO[];
}) {
  const router = useRouter();
  const canEditAny = canParticipate(role);

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [sortBy, setSortBy] = React.useState<"latest" | "popular">("latest");
  const [expandedComments, setExpandedComments] = React.useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingIdea, setEditingIdea] = React.useState<IdeaDTO | null>(null);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [category, setCategory] = React.useState<IdeaCategory>("activities");
  const [status, setStatus] = React.useState<IdeaStatus>("proposed");
  const [imageUrl, setImageUrl] = React.useState("");
  const [imagePublicId, setImagePublicId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  function openNew() {
    setEditingIdea(null);
    setTitle("");
    setDescription("");
    setCategory("activities");
    setStatus("proposed");
    setImageUrl("");
    setImagePublicId("");
    setDialogOpen(true);
  }

  function openEdit(idea: IdeaDTO) {
    setEditingIdea(idea);
    setTitle(idea.title);
    setDescription(idea.description);
    setCategory(idea.category);
    setStatus(idea.status);
    setImageUrl(idea.imageUrl || "");
    setImagePublicId("");
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        title,
        description,
        category,
        status,
        imageUrl,
        imagePublicId: imagePublicId || undefined,
      };
      const res = editingIdea
        ? await updateIdeaAction(tripId, editingIdea.id, payload)
        : await createIdeaAction(tripId, payload);

      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(editingIdea ? "Idea updated" : "Idea shared!");
      setDialogOpen(false);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReact(ideaId: string, value: "like" | "dislike") {
    const res = await reactAction(tripId, "idea", ideaId, value);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  async function handleDelete(ideaId: string) {
    const res = await deleteIdeaAction(tripId, ideaId);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Idea deleted");
    router.refresh();
  }

  async function handleConvertToTask(ideaId: string) {
    const res = await convertIdeaToTaskAction(tripId, ideaId);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Idea converted into a task");
    router.refresh();
  }

  async function handleConvertToMeal(ideaId: string) {
    const dateStr = tripStartDate.slice(0, 10);
    const res = await convertIdeaToMealAction(tripId, ideaId, dateStr);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Idea added to Meal Planner");
    router.refresh();
  }

  const filtered = ideas
    .filter((i) => (categoryFilter === "all" ? true : i.category === categoryFilter))
    .filter((i) =>
      search.trim()
        ? i.title.toLowerCase().includes(search.toLowerCase()) ||
          i.description.toLowerCase().includes(search.toLowerCase())
        : true
    )
    .sort((a, b) =>
      sortBy === "popular"
        ? b.likesCount - a.likesCount
        : new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Ideas &amp; Suggestions</h2>
          <p className="text-sm text-muted-foreground">
            Brainstorm hikes, games, meals, and equipment together before locking plans.
          </p>
        </div>
        {canEditAny ? (
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" />
            New Idea
          </Button>
        ) : null}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ideas..."
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="all">All categories</option>
          {IDEA_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatLabel(c)}
            </option>
          ))}
        </Select>
        <Select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as "latest" | "popular")}
          className="sm:w-40"
        >
          <option value="latest">Latest first</option>
          <option value="popular">Most popular</option>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Lightbulb}
          title="No ideas match"
          description="Share an activity, dinner suggestion, or equipment idea for the trip."
        />
      ) : (
        <div className="grid gap-4">
          {filtered.map((idea) => {
            const canModify = canEditOrDeleteOwnResource(
              role,
              currentUserId,
              idea.author.id
            );
            const commentsOpen = expandedComments === idea.id;

            return (
              <Card key={idea.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">{formatLabel(idea.category)}</Badge>
                        <Badge variant="outline">{formatLabel(idea.status)}</Badge>
                        {idea.convertedEntityType ? (
                          <Badge variant="success">
                            Converted to {idea.convertedEntityType}
                          </Badge>
                        ) : null}
                      </div>
                      <CardTitle className="text-lg pt-1">{idea.title}</CardTitle>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Avatar src={idea.author.avatarUrl} name={idea.author.name} size="sm" />
                        <span>{idea.author.name}</span>
                        <span>·</span>
                        <span>{formatTimestamp(idea.createdAt, timezone)}</span>
                      </div>
                    </div>

                    {canModify ? (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(idea)}
                          title="Edit idea"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(idea.id)}
                          title="Delete idea"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {idea.description ? (
                    <p className="text-sm text-foreground/90 whitespace-pre-line">
                      {idea.description}
                    </p>
                  ) : null}

                  {idea.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={idea.imageUrl}
                      alt={idea.title}
                      className="max-h-64 rounded-xl object-cover border border-border"
                    />
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant={idea.myReaction === "like" ? "default" : "outline"}
                        disabled={!canEditAny}
                        onClick={() => handleReact(idea.id, "like")}
                      >
                        <ThumbsUp className="h-3.5 w-3.5" />
                        {idea.likesCount}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={idea.myReaction === "dislike" ? "destructive" : "outline"}
                        disabled={!canEditAny}
                        onClick={() => handleReact(idea.id, "dislike")}
                      >
                        <ThumbsDown className="h-3.5 w-3.5" />
                        {idea.dislikesCount}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setExpandedComments(commentsOpen ? null : idea.id)
                        }
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Comments ({idea.commentsCount})
                      </Button>
                    </div>

                    {canEditAny && !idea.convertedEntityType ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleConvertToTask(idea.id)}
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                          To Task
                        </Button>
                        {idea.category === "food" || idea.status === "approved" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => handleConvertToMeal(idea.id)}
                          >
                            <UtensilsCrossed className="h-3.5 w-3.5" />
                            To Meal
                          </Button>
                        ) : null}
                      </div>
                    ) : null}
                  </div>

                  {commentsOpen ? (
                    <CommentThread
                      tripId={tripId}
                      targetType="idea"
                      targetId={idea.id}
                      currentUserId={currentUserId}
                      role={role}
                      timezone={timezone}
                    />
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingIdea ? "Edit Idea" : "Share a New Idea"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="idea-title">Title</Label>
              <Input
                id="idea-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Cross-country ski tour to Rjukandefossen"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="idea-cat">Category</Label>
                <Select
                  id="idea-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as IdeaCategory)}
                >
                  {IDEA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {formatLabel(c)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="idea-status">Status</Label>
                <Select
                  id="idea-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as IdeaStatus)}
                >
                  {IDEA_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {formatLabel(s)}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="idea-desc">Description</Label>
              <Textarea
                id="idea-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details, links, estimated duration or cost..."
              />
            </div>

            <div className="space-y-1.5">
              <Label>Image (optional)</Label>
              <CloudinaryUploader
                tripId={tripId}
                category="idea"
                accept="image/*"
                label="Attach photo"
                currentUrl={imageUrl}
                onUploaded={(f) => {
                  setImageUrl(f.url);
                  setImagePublicId(f.cloudinaryPublicId);
                }}
                onClear={() => {
                  setImageUrl("");
                  setImagePublicId("");
                }}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {editingIdea ? "Save Changes" : "Post Idea"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
