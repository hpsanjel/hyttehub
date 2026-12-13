"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import type { AuthenticatedUser } from "@/lib/auth";
import {
  changePasswordAction,
  updateProfileAction,
} from "@/actions/account";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";

const TIMEZONES = [
  "Europe/Oslo",
  "Europe/Stockholm",
  "Europe/Copenhagen",
  "Europe/London",
  "Europe/Berlin",
  "UTC",
  "America/New_York",
];

export function ProfileSettingsClient({ user }: { user: AuthenticatedUser }) {
  const router = useRouter();
  const [name, setName] = React.useState(user.name);
  const [timezone, setTimezone] = React.useState(user.timezone || "Europe/Oslo");
  const [avatarUrl, setAvatarUrl] = React.useState(user.avatarUrl || "");
  const [avatarPublicId, setAvatarPublicId] = React.useState("");
  const [prefs, setPrefs] = React.useState(user.notificationPreferences);
  const [savingProfile, setSavingProfile] = React.useState(false);

  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [savingPassword, setSavingPassword] = React.useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await updateProfileAction({
        name,
        timezone,
        avatarUrl,
        avatarPublicId: avatarPublicId || undefined,
        notificationPreferences: prefs,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Profile updated");
      router.refresh();
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await changePasswordAction({ currentPassword, newPassword });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile &amp; Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Manage your display name, profile photo, timezone, and email notification preferences.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Account Profile</CardTitle>
          <CardDescription className="flex items-center gap-2 pt-1">
            <span>{user.email}</span>
            {user.emailVerified ? (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3 w-3" /> Verified
              </Badge>
            ) : (
              <Badge variant="warning" className="gap-1">
                <AlertTriangle className="h-3 w-3" /> Unverified
              </Badge>
            )}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSaveProfile}>
          <CardContent className="space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar src={avatarUrl} name={name || user.name} size="lg" />
              <div className="space-y-1">
                <CloudinaryUploader
                  category="avatar"
                  accept="image/*"
                  label="Upload profile photo"
                  onUploaded={(file) => {
                    setAvatarUrl(file.url);
                    setAvatarPublicId(file.cloudinaryPublicId);
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  PNG, JPG, or WebP up to 10 MB via Cloudinary.
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="name">Display name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="timezone">Timezone</Label>
                <Select
                  id="timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                >
                  {TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t border-border">
              <h3 className="text-sm font-semibold">Notification Preferences</h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {[
                  { key: "emailInvitations", label: "Trip invitation emails" },
                  { key: "emailTaskAssignments", label: "Task assignment emails" },
                  { key: "emailMentions", label: "Mention emails" },
                  { key: "emailAnnouncements", label: "Trip announcement emails" },
                  { key: "inAppAll", label: "In-app notifications" },
                ].map((item) => {
                  const k = item.key as keyof typeof prefs;
                  return (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 rounded-xl border border-border p-3 text-sm cursor-pointer hover:bg-muted/40"
                    >
                      <input
                        type="checkbox"
                        checked={prefs[k]}
                        onChange={(e) =>
                          setPrefs((prev) => ({
                            ...prev,
                            [k]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-primary rounded"
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save profile &amp; preferences
            </Button>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <CardDescription>
            Update your password regularly to keep your cabin trips secure.
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleChangePassword}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="currentPassword">Current password</Label>
                <Input
                  id="currentPassword"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="newPassword">New password</Label>
                <Input
                  id="newPassword"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={8}
                  required
                />
              </div>
            </div>
            <Button type="submit" variant="outline" disabled={savingPassword}>
              {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Update password
            </Button>
          </CardContent>
        </form>
      </Card>
    </div>
  );
}
