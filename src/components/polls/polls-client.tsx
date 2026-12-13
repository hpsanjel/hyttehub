"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  BarChart3,
  Plus,
  Trash2,
  Lock,
  Loader2,
  ArrowUp,
  ArrowDown,
  Clock,
  CheckCircle2,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { POLL_TYPES, type PollType, type TripRole } from "@/constants";
import {
  closePollAction,
  createPollAction,
  votePollAction,
} from "@/actions/collaboration";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatTimestamp } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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

export interface PollDTO {
  id: string;
  title: string;
  description: string;
  pollType: PollType;
  options: Array<{ id: string; label: string }>;
  startsAt: string;
  closesAt?: string;
  anonymous: boolean;
  allowVoteChanges: boolean;
  allowMultiple: boolean;
  maxSelections: number;
  visibility: "public" | "after_vote" | "after_close";
  closed: boolean;
  totalVotesCount: number;
  canSeeResults: boolean;
  results: Array<{
    id: string;
    label: string;
    votes: number;
    score: number;
    voters: string[];
  }>;
  myVote: {
    selectedOptionIds: string[];
    rankedOptionIds: string[];
  } | null;
  author: { id: string; name: string };
  createdAt: string;
}

const CHART_COLORS = ["#244B3C", "#4C7D67", "#D8A66A", "#68736C", "#8EA898"];

function PollCard({
  poll,
  tripId,
  currentUserId,
  role,
  timezone,
}: {
  poll: PollDTO;
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
}) {
  const router = useRouter();
  const canVote = canParticipate(role) && !poll.closed;
  const canClose =
    !poll.closed &&
    canEditOrDeleteOwnResource(role, currentUserId, poll.author.id);

  const [selected, setSelected] = React.useState<string[]>(
    poll.myVote?.selectedOptionIds ?? []
  );
  const [ranked, setRanked] = React.useState<string[]>(
    poll.myVote?.rankedOptionIds?.length
      ? poll.myVote.rankedOptionIds
      : poll.options.map((o) => o.id)
  );
  const [voting, setVoting] = React.useState(false);

  const alreadyVoted = Boolean(poll.myVote);
  const voteLocked = alreadyVoted && !poll.allowVoteChanges;

  function toggleChoice(optionId: string) {
    if (poll.allowMultiple) {
      setSelected((prev) => {
        if (prev.includes(optionId)) {
          return prev.filter((id) => id !== optionId);
        }
        if (prev.length >= poll.maxSelections) {
          toast.error(`Maximum ${poll.maxSelections} selections allowed`);
          return prev;
        }
        return [...prev, optionId];
      });
    } else {
      setSelected([optionId]);
    }
  }

  function moveRank(index: number, direction: -1 | 1) {
    const next = [...ranked];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setRanked(next);
  }

  async function submitVote() {
    setVoting(true);
    try {
      const res = await votePollAction(tripId, {
        pollId: poll.id,
        selectedOptionIds: poll.pollType === "ranked" ? [] : selected,
        rankedOptionIds: poll.pollType === "ranked" ? ranked : [],
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(alreadyVoted ? "Vote updated" : "Vote submitted!");
      router.refresh();
    } finally {
      setVoting(false);
    }
  }

  async function handleClose() {
    const res = await closePollAction(tripId, poll.id);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Poll closed");
    router.refresh();
  }

  const optionLabelMap = new Map(poll.options.map((o) => [o.id, o.label]));

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={poll.closed ? "muted" : "default"}>
                {poll.closed ? "Closed" : "Open"}
              </Badge>
              <Badge variant="outline">{formatLabel(poll.pollType)}</Badge>
              {poll.anonymous ? <Badge variant="secondary">Anonymous</Badge> : null}
              {alreadyVoted ? (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Voted
                </Badge>
              ) : null}
            </div>
            <CardTitle className="text-lg pt-1">{poll.title}</CardTitle>
            {poll.description ? (
              <CardDescription>{poll.description}</CardDescription>
            ) : null}
            <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-2 pt-1">
              <span>Created by {poll.author.name}</span>
              <span>·</span>
              <span>{poll.totalVotesCount} participants voted</span>
              {poll.closesAt ? (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Closes {formatTimestamp(poll.closesAt, timezone)}
                  </span>
                </>
              ) : null}
            </p>
          </div>
          {canClose ? (
            <Button variant="outline" size="sm" onClick={handleClose}>
              <Lock className="h-3.5 w-3.5" />
              Close Poll
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Voting UI */}
        {canVote && !voteLocked ? (
          <div className="space-y-2.5">
            {poll.pollType === "ranked" ? (
              <div className="space-y-2">
                <p className="text-xs text-muted-foreground">
                  Order options from #1 (top preference) downwards:
                </p>
                {ranked.map((optId, idx) => (
                  <div
                    key={optId}
                    className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3 py-2 text-sm"
                  >
                    <span className="font-medium">
                      #{idx + 1} · {optionLabelMap.get(optId)}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === 0}
                        onClick={() => moveRank(idx, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        disabled={idx === ranked.length - 1}
                        onClick={() => moveRank(idx, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {poll.options.map((opt) => {
                  const isChecked = selected.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleChoice(opt.id)}
                      className={`w-full text-left rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer flex items-center justify-between ${
                        isChecked
                          ? "border-primary bg-secondary/70 text-primary"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`h-4 w-4 rounded-full border ${
                          isChecked ? "bg-primary border-primary" : "border-input"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            <Button
              type="button"
              size="sm"
              onClick={submitVote}
              disabled={voting || (poll.pollType !== "ranked" && selected.length === 0)}
            >
              {voting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {alreadyVoted ? "Update Vote" : "Submit Vote"}
            </Button>
          </div>
        ) : voteLocked ? (
          <p className="text-xs text-muted-foreground">
            Your vote is recorded (vote changes are disabled for this poll).
          </p>
        ) : null}

        {/* Results Chart */}
        {poll.canSeeResults && poll.results.length > 0 ? (
          <div className="pt-3 border-t border-border space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {poll.pollType === "ranked" ? "Preference Score (Borda)" : "Results"}
            </h4>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={poll.results}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <XAxis type="number" allowDecimals={false} fontSize={12} />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={130}
                    fontSize={12}
                    tickLine={false}
                  />
                  <Tooltip />
                  <Bar
                    dataKey={poll.pollType === "ranked" ? "score" : "votes"}
                    radius={[0, 6, 6, 0]}
                  >
                    {poll.results.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {!poll.anonymous ? (
              <div className="grid gap-1.5 text-xs text-muted-foreground">
                {poll.results.map((r) => (
                  <div key={r.id}>
                    <strong className="text-foreground">{r.label}:</strong>{" "}
                    {r.voters.length > 0 ? r.voters.join(", ") : "No votes"}
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground border-t border-border pt-3">
            Results will be visible {poll.visibility === "after_vote" ? "after you vote" : "once the poll closes"}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function PollsClient({
  tripId,
  currentUserId,
  role,
  timezone,
  polls,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  polls: PollDTO[];
}) {
  const router = useRouter();
  const canCreate = canParticipate(role);

  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [pollType, setPollType] = React.useState<PollType>("single_choice");
  const [options, setOptions] = React.useState(["", ""]);
  const [closesAt, setClosesAt] = React.useState("");
  const [anonymous, setAnonymous] = React.useState(false);
  const [allowVoteChanges, setAllowVoteChanges] = React.useState(true);
  const [maxSelections, setMaxSelections] = React.useState(2);
  const [visibility, setVisibility] = React.useState<"public" | "after_vote" | "after_close">("public");
  const [submitting, setSubmitting] = React.useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const cleanedOptions =
        pollType === "yes_no"
          ? ["Yes", "No"]
          : options.map((o) => o.trim()).filter(Boolean);

      const res = await createPollAction(tripId, {
        title,
        description,
        pollType,
        options: cleanedOptions,
        closesAt: closesAt || undefined,
        anonymous,
        allowVoteChanges,
        allowMultiple: pollType === "multiple_choice",
        maxSelections: pollType === "multiple_choice" ? maxSelections : 1,
        visibility,
      });

      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Poll created!");
      setOpen(false);
      setTitle("");
      setDescription("");
      setOptions(["", ""]);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Polls &amp; Voting</h2>
          <p className="text-sm text-muted-foreground">
            Settle dates, dinner menus, and group activities quickly with transparent charts.
          </p>
        </div>
        {canCreate ? (
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" />
            Create Poll
          </Button>
        ) : null}
      </div>

      {polls.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No polls yet"
          description="Create a poll to vote on cabin dates, ski passes, or Friday night dinner."
        />
      ) : (
        <div className="space-y-4">
          {polls.map((poll) => (
            <PollCard
              key={poll.id}
              poll={poll}
              tripId={tripId}
              currentUserId={currentUserId}
              role={role}
              timezone={timezone}
            />
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create a Poll</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="poll-title">Question / Title</Label>
              <Input
                id="poll-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Which weekend works best for Hemsedal?"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="poll-desc">Description (optional)</Label>
              <Textarea
                id="poll-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Extra context for voters..."
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="poll-type">Poll type</Label>
                <Select
                  id="poll-type"
                  value={pollType}
                  onChange={(e) => setPollType(e.target.value as PollType)}
                >
                  {POLL_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {formatLabel(t)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="poll-vis">Results visibility</Label>
                <Select
                  id="poll-vis"
                  value={visibility}
                  onChange={(e) =>
                    setVisibility(e.target.value as "public" | "after_vote" | "after_close")
                  }
                >
                  <option value="public">Always visible</option>
                  <option value="after_vote">After voting</option>
                  <option value="after_close">After poll closes</option>
                </Select>
              </div>
            </div>

            {pollType === "multiple_choice" ? (
              <div className="space-y-1.5">
                <Label htmlFor="max-sel">Maximum selections</Label>
                <Input
                  id="max-sel"
                  type="number"
                  min={1}
                  max={20}
                  value={maxSelections}
                  onChange={(e) => setMaxSelections(Number(e.target.value) || 2)}
                />
              </div>
            ) : null}

            {pollType !== "yes_no" ? (
              <div className="space-y-2">
                <Label>Options</Label>
                {options.map((opt, idx) => (
                  <div key={idx} className="flex gap-2">
                    <Input
                      value={opt}
                      onChange={(e) => {
                        const next = [...options];
                        next[idx] = e.target.value;
                        setOptions(next);
                      }}
                      placeholder={`Option ${idx + 1}`}
                      required
                    />
                    {options.length > 2 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() =>
                          setOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                ))}
                {options.length < 20 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setOptions((prev) => [...prev, ""])}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Option
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="closesAt">Closing date/time (optional)</Label>
              <Input
                id="closesAt"
                type="datetime-local"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymous}
                  onChange={(e) => setAnonymous(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Anonymous voting
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowVoteChanges}
                  onChange={(e) => setAllowVoteChanges(e.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Allow vote changes
              </label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Launch Poll
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
