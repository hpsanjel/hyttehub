"use client";

import * as React from "react";
import { Loader2, Reply, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CommentTargetType } from "@/models/Comment";
import type { TripRole } from "@/constants";
import {
  createCommentAction,
  deleteCommentAction,
  loadCommentsAction,
} from "@/actions/collaboration";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatTimestamp } from "@/lib/utils/dates";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface CommentDTO {
  id: string;
  targetType: string;
  targetId: string;
  parentCommentId?: string;
  content: string;
  imageUrl?: string;
  author: { id: string; name: string; avatarUrl?: string };
  createdAt: string;
}

export function CommentThread({
  tripId,
  targetType,
  targetId,
  currentUserId,
  role,
  timezone,
}: {
  tripId: string;
  targetType: CommentTargetType;
  targetId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
}) {
  const [comments, setComments] = React.useState<CommentDTO[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [text, setText] = React.useState("");
  const [replyTo, setReplyTo] = React.useState<CommentDTO | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const refresh = React.useCallback(async () => {
    const res = await loadCommentsAction(tripId, targetType, targetId);
    if ("comments" in res && res.comments) {
      setComments(res.comments);
    }
    setLoading(false);
  }, [tripId, targetType, targetId]);

  React.useEffect(() => {
    let active = true;
    loadCommentsAction(tripId, targetType, targetId).then((res) => {
      if (!active) return;
      if ("comments" in res && res.comments) {
        setComments(res.comments);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tripId, targetType, targetId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setSubmitting(true);
    try {
      const res = await createCommentAction(tripId, {
        targetType,
        targetId,
        parentCommentId: replyTo?.id,
        content: text,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      setText("");
      setReplyTo(null);
      await refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(commentId: string) {
    const res = await deleteCommentAction(tripId, commentId);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    await refresh();
  }

  const rootComments = comments.filter((c) => !c.parentCommentId);
  const repliesByParent = new Map<string, CommentDTO[]>();
  for (const c of comments) {
    if (c.parentCommentId) {
      const list = repliesByParent.get(c.parentCommentId) ?? [];
      list.push(c);
      repliesByParent.set(c.parentCommentId, list);
    }
  }

  const renderItem = (c: CommentDTO, isReply = false) => (
    <div
      key={c.id}
      className={isReply ? "ml-7 pl-3 border-l-2 border-border mt-2" : "pt-2.5"}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Avatar src={c.author.avatarUrl} name={c.author.name} size="sm" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">{c.author.name}</span>
              <span className="text-muted-foreground">
                {formatTimestamp(c.createdAt, timezone)}
              </span>
            </div>
            <p className="text-sm text-foreground/90 whitespace-pre-wrap mt-0.5">
              {c.content}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!isReply && canParticipate(role) ? (
            <button
              type="button"
              onClick={() => setReplyTo(c)}
              className="p-1 text-muted-foreground hover:text-primary cursor-pointer"
              title="Reply"
            >
              <Reply className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {canEditOrDeleteOwnResource(role, currentUserId, c.author.id) ? (
            <button
              type="button"
              onClick={() => handleDelete(c.id)}
              className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
              title="Delete comment"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
      {(repliesByParent.get(c.id) ?? []).map((r) => renderItem(r, true))}
    </div>
  );

  return (
    <div className="space-y-3 border-t border-border pt-3 mt-3">
      {loading ? (
        <p className="text-xs text-muted-foreground">Loading comments...</p>
      ) : rootComments.length === 0 ? (
        <p className="text-xs text-muted-foreground">No comments yet.</p>
      ) : (
        <div className="space-y-2">{rootComments.map((c) => renderItem(c))}</div>
      )}

      {canParticipate(role) ? (
        <form onSubmit={handleSubmit} className="space-y-1.5">
          {replyTo ? (
            <div className="flex items-center justify-between text-xs text-muted-foreground bg-muted px-2.5 py-1 rounded-md">
              <span>Replying to {replyTo.author.name}</span>
              <button
                type="button"
                onClick={() => setReplyTo(null)}
                className="underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : null}
          <div className="flex gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Write a comment... (use @Name to mention)"
              className="h-9 text-sm"
            />
            <Button type="submit" size="sm" disabled={submitting || !text.trim()}>
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
