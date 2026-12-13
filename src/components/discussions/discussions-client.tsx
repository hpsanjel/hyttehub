"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  MessageSquare,
  Plus,
  Pin,
  Trash2,
  Heart,
  Search,
  Loader2,
} from "lucide-react";
import {
  DISCUSSION_CATEGORIES,
  type DiscussionCategory,
  type TripRole,
} from "@/constants";
import {
  createDiscussionAction,
  deleteDiscussionAction,
  reactAction,
  togglePinDiscussionAction,
} from "@/actions/collaboration";
import {
  canEditOrDeleteOwnResource,
  canModerateContent,
  canParticipate,
} from "@/lib/roles";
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

export interface DiscussionDTO {
  id: string;
  title: string;
  content: string;
  category: DiscussionCategory;
  pinned: boolean;
  imageUrl?: string;
  replyCount: number;
  reactionsCount: number;
  myReaction: string | null;
  lastActivityAt: string;
  author: { id: string; name: string; avatarUrl?: string };
  createdAt: string;
}

export function DiscussionsClient({
  tripId,
  currentUserId,
  role,
  timezone,
  discussions,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  discussions: DiscussionDTO[];
}) {
  const router = useRouter();
  const canPost = canParticipate(role);
  const canPin = canModerateContent(role);

  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(
    discussions[0]?.id ?? null
  );

  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [content, setContent] = React.useState("");
  const [category, setCategory] = React.useState<DiscussionCategory>("general");
  const [imageUrl, setImageUrl] = React.useState("");
  const [imagePublicId, setImagePublicId] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createDiscussionAction(tripId, {
        title,
        content,
        category,
        imageUrl,
        imagePublicId: imagePublicId || undefined,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Topic posted!");
      setOpen(false);
      setTitle("");
      setContent("");
      setImageUrl("");
      setImagePublicId("");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePin(id: string) {
    const res = await togglePinDiscussionAction(tripId, id);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  async function handleDelete(id: string) {
    const res = await deleteDiscussionAction(tripId, id);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Discussion deleted");
    router.refresh();
  }

  async function handleReact(id: string) {
    const res = await reactAction(tripId, "discussion", id, "heart");
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    router.refresh();
  }

  const filtered = discussions
    .filter((d) => (categoryFilter === "all" ? true : d.category === categoryFilter))
    .filter((d) =>
      search.trim()
        ? d.title.toLowerCase().includes(search.toLowerCase()) ||
          d.content.toLowerCase().includes(search.toLowerCase())
        : true
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Discussion Forum</h2>
          <p className="text-sm text-muted-foreground">
            Topic-based conversations with pinned announcements, @mentions, and replies.
          </p>
        </div>
        {canPost ? (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            New Topic
          </Button>
        ) : null}
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search discussions..."
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-48"
        >
          <option value="all">All categories</option>
          {DISCUSSION_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatLabel(c)}
            </option>
          ))}
        </Select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No discussions yet"
          description="Start a topic to coordinate carpooling, cabin rules, or grocery stops."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((d) => {
            const expanded = expandedId === d.id;
            const canDelete = canEditOrDeleteOwnResource(
              role,
              currentUserId,
              d.author.id
            );

            return (
              <Card key={d.id} className={d.pinned ? "border-accent" : undefined}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        {d.pinned ? (
                          <Badge variant="accent" className="gap-1">
                            <Pin className="h-3 w-3" /> Pinned
                          </Badge>
                        ) : null}
                        <Badge variant="secondary">{formatLabel(d.category)}</Badge>
                      </div>
                      <CardTitle className="text-lg pt-1">{d.title}</CardTitle>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Avatar src={d.author.avatarUrl} name={d.author.name} size="sm" />
                        <span>{d.author.name}</span>
                        <span>·</span>
                        <span>Last activity {formatTimestamp(d.lastActivityAt, timezone)}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      {canPin ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handlePin(d.id)}
                          title={d.pinned ? "Unpin topic" : "Pin topic"}
                        >
                          <Pin className="h-4 w-4" />
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(d.id)}
                          title="Delete discussion"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="text-sm text-foreground/90 whitespace-pre-line">
                    {d.content}
                  </p>

                  {d.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={d.imageUrl}
                      alt={d.title}
                      className="max-h-64 rounded-xl object-cover border border-border"
                    />
                  ) : null}

                  <div className="flex items-center gap-2 pt-2 border-t border-border">
                    <Button
                      type="button"
                      size="sm"
                      variant={d.myReaction === "heart" ? "default" : "outline"}
                      disabled={!canPost}
                      onClick={() => handleReact(d.id)}
                    >
                      <Heart className="h-3.5 w-3.5" />
                      {d.reactionsCount}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setExpandedId(expanded ? null : d.id)}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      Replies ({d.replyCount})
                    </Button>
                  </div>

                  {expanded ? (
                    <CommentThread
                      tripId={tripId}
                      targetType="discussion"
                      targetId={d.id}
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Start a Discussion</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="disc-title">Topic title</Label>
              <Input
                id="disc-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Carpooling from Oslo S on Friday"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="disc-cat">Category</Label>
              <Select
                id="disc-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as DiscussionCategory)}
              >
                {DISCUSSION_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {formatLabel(c)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="disc-content">Message</Label>
              <Textarea
                id="disc-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your topic... Mention someone with @Name"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Image attachment (optional)</Label>
              <CloudinaryUploader
                tripId={tripId}
                category="discussion"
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
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Post Topic
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
