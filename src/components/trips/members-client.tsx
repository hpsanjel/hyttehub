"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { UserPlus, Copy, Trash2, Loader2, Mail, Shield } from "lucide-react";
import { TRIP_ROLES, type TripRole } from "@/constants";
import {
  inviteMemberAction,
  removeMemberAction,
  revokeInvitationAction,
  updateMemberRoleAction,
} from "@/actions/trips";
import { canManageMembers } from "@/lib/roles";
import { formatTimestamp } from "@/lib/utils/dates";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

interface MemberDTO {
  id: string;
  userId: string;
  name: string;
  email: string;
  avatarUrl?: string;
  role: TripRole;
  joinedAt: string;
}

interface InvitationDTO {
  id: string;
  email: string;
  role: TripRole;
  status: string;
  expiresAt: string;
  createdAt: string;
}

export function MembersClient({
  tripId,
  currentUserId,
  actorRole,
  members,
  invitations,
  timezone,
}: {
  tripId: string;
  currentUserId: string;
  actorRole: TripRole;
  members: MemberDTO[];
  invitations: InvitationDTO[];
  timezone: string;
}) {
  const router = useRouter();
  const canManage = canManageMembers(actorRole);

  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState<TripRole>("member");
  const [inviting, setInviting] = React.useState(false);
  const [lastInviteUrl, setLastInviteUrl] = React.useState("");
  const [removingUser, setRemovingUser] = React.useState<MemberDTO | null>(null);
  const [removing, setRemoving] = React.useState(false);

  const availableInviteRoles =
    actorRole === "owner"
      ? TRIP_ROLES
      : (["member", "viewer"] as const);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviting(true);
    try {
      const res = await inviteMemberAction(tripId, { email, role });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success(`Invitation created for ${email}`);
      if ("invitation" in res && res.invitation?.inviteUrl) {
        setLastInviteUrl(res.invitation.inviteUrl);
      }
      setEmail("");
      router.refresh();
    } finally {
      setInviting(false);
    }
  }

  async function handleRoleChange(memberUserId: string, nextRole: TripRole) {
    const res = await updateMemberRoleAction(tripId, {
      memberUserId,
      role: nextRole,
    });
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Member role updated");
    router.refresh();
  }

  async function handleRemove() {
    if (!removingUser) return;
    setRemoving(true);
    try {
      const res = await removeMemberAction(tripId, removingUser.userId);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Member removed");
      setRemovingUser(null);
      router.refresh();
    } finally {
      setRemoving(false);
    }
  }

  async function handleRevokeInvite(invitationId: string) {
    const res = await revokeInvitationAction(tripId, invitationId);
    if ("error" in res && res.error) {
      toast.error(res.error);
      return;
    }
    toast.success("Invitation revoked");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {canManage ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-primary" />
              Invite Members
            </CardTitle>
            <CardDescription>
              Invite friends or family to this private trip. Invitations expire after 7 days.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleInvite} className="grid gap-3 sm:grid-cols-[1fr_160px_auto] items-end">
              <div className="space-y-1.5">
                <Label htmlFor="invite-email">Email address</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="ingrid@example.no"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role">Role</Label>
                <Select
                  id="invite-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as TripRole)}
                >
                  {availableInviteRoles.map((r) => (
                    <option key={r} value={r}>
                      {r.charAt(0).toUpperCase() + r.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>
              <Button type="submit" disabled={inviting}>
                {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Send Invite
              </Button>
            </form>

            {lastInviteUrl ? (
              <div className="rounded-xl border border-border bg-secondary/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <span className="truncate font-mono">{lastInviteUrl}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(lastInviteUrl);
                    toast.success("Invite link copied");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy link
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Trip Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {members.map((m) => {
            const isSelf = m.userId === currentUserId;
            const canEditRole =
              canManage &&
              (actorRole === "owner" || (m.role !== "owner" && m.role !== "admin"));
            const canRemove =
              (isSelf && m.role !== "owner") ||
              (canManage &&
                m.role !== "owner" &&
                (actorRole === "owner" || m.role !== "admin"));

            return (
              <div
                key={m.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar src={m.avatarUrl} name={m.name} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {m.name} {isSelf ? <span className="text-muted-foreground">(You)</span> : null}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">{m.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {canEditRole ? (
                    <Select
                      value={m.role}
                      onChange={(e) =>
                        handleRoleChange(m.userId, e.target.value as TripRole)
                      }
                      className="h-8 w-32 text-xs"
                    >
                      {(actorRole === "owner" ? TRIP_ROLES : (["member", "viewer"] as const)).map(
                        (r) => (
                          <option key={r} value={r}>
                            {r.charAt(0).toUpperCase() + r.slice(1)}
                          </option>
                        )
                      )}
                    </Select>
                  ) : (
                    <Badge variant="outline" className="capitalize">
                      {m.role}
                    </Badge>
                  )}

                  {canRemove ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setRemovingUser(m)}
                      title={isSelf ? "Leave trip" : "Remove member"}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {invitations.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-4 w-4 text-primary" />
              Pending Invitations ({invitations.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-medium">{inv.email}</p>
                  <p className="text-xs text-muted-foreground">
                    Role: <span className="capitalize">{inv.role}</span> · Expires{" "}
                    {formatTimestamp(inv.expiresAt, timezone)}
                  </p>
                </div>
                {canManage ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleRevokeInvite(inv.id)}
                  >
                    Revoke
                  </Button>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(removingUser)}
        onOpenChange={(open) => !open && setRemovingUser(null)}
        title={removingUser?.userId === currentUserId ? "Leave trip?" : "Remove member?"}
        description={`Are you sure you want to remove ${removingUser?.name} from this trip workspace?`}
        confirmLabel="Remove"
        loading={removing}
        onConfirm={handleRemove}
      />
    </div>
  );
}
