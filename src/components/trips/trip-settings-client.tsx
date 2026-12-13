"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Archive, Trash2 } from "lucide-react";
import {
  SUPPORTED_CURRENCIES,
  TRIP_STATUSES,
  type TripRole,
} from "@/constants";
import {
  archiveTripAction,
  deleteTripAction,
  updateTripAction,
} from "@/actions/trips";
import { canArchiveOrDeleteTrip, canModifyTripSettings } from "@/lib/roles";
import { formatMinorToMajorString } from "@/lib/utils/money";
import { toDateOnlyISO } from "@/lib/utils/dates";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";

export function TripSettingsClient({
  trip,
  role,
}: {
  trip: {
    id: string;
    name: string;
    destination: string;
    description: string;
    startDate: string;
    endDate: string;
    location: string;
    address: string;
    coverImageUrl?: string;
    estimatedBudgetMinor: number;
    currency: string;
    status: string;
  };
  role: TripRole;
}) {
  const router = useRouter();
  const canEdit = canModifyTripSettings(role);
  const canDelete = canArchiveOrDeleteTrip(role);

  const [name, setName] = React.useState(trip.name);
  const [destination, setDestination] = React.useState(trip.destination);
  const [description, setDescription] = React.useState(trip.description);
  const [startDate, setStartDate] = React.useState(toDateOnlyISO(trip.startDate));
  const [endDate, setEndDate] = React.useState(toDateOnlyISO(trip.endDate));
  const [location, setLocation] = React.useState(trip.location);
  const [address, setAddress] = React.useState(trip.address);
  const [estimatedBudget, setEstimatedBudget] = React.useState(
    formatMinorToMajorString(trip.estimatedBudgetMinor)
  );
  const [currency, setCurrency] = React.useState(trip.currency);
  const [status, setStatus] = React.useState(trip.status);
  const [coverImageUrl, setCoverImageUrl] = React.useState(trip.coverImageUrl || "");
  const [coverImagePublicId, setCoverImagePublicId] = React.useState("");

  const [saving, setSaving] = React.useState(false);
  const [confirmArchive, setConfirmArchive] = React.useState(false);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await updateTripAction(trip.id, {
        name,
        destination,
        description,
        startDate,
        endDate,
        location,
        address,
        estimatedBudget,
        currency,
        status,
        coverImageUrl,
        coverImagePublicId: coverImagePublicId || undefined,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Trip settings saved");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleArchive() {
    setBusyAction(true);
    try {
      const res = await archiveTripAction(trip.id);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Trip archived");
      setConfirmArchive(false);
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  }

  async function handleDelete() {
    setBusyAction(true);
    try {
      const res = await deleteTripAction(trip.id);
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Trip deleted permanently");
      router.push("/trips");
      router.refresh();
    } finally {
      setBusyAction(false);
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <Card>
        <CardHeader>
          <CardTitle>Trip Settings</CardTitle>
          <CardDescription>
            {canEdit
              ? "Update dates, location, budget, and status for this trip."
              : "Only trip admins and owners can modify trip settings."}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSave}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="name">Trip name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="destination">Destination</Label>
                <Input
                  id="destination"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="status">Status</Label>
                <Select
                  id="status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  disabled={!canEdit}
                >
                  {TRIP_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="startDate">Start date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="endDate">End date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={!canEdit}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="location">Cabin / Location</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  disabled={!canEdit}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="address">Address</Label>
                <Input
                  id="address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  disabled={!canEdit}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="budget">Estimated budget</Label>
                <Input
                  id="budget"
                  value={estimatedBudget}
                  onChange={(e) => setEstimatedBudget(e.target.value)}
                  disabled={!canEdit}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency</Label>
                <Select
                  id="currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  disabled={!canEdit}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={!canEdit}
                />
              </div>

              {canEdit ? (
                <div className="sm:col-span-2 space-y-1.5">
                  <Label>Cover photo</Label>
                  <CloudinaryUploader
                    tripId={trip.id}
                    category="cover"
                    accept="image/*"
                    label="Update cover image"
                    currentUrl={coverImageUrl}
                    onUploaded={(file) => {
                      setCoverImageUrl(file.url);
                      setCoverImagePublicId(file.cloudinaryPublicId);
                    }}
                    onClear={() => {
                      setCoverImageUrl("");
                      setCoverImagePublicId("");
                    }}
                  />
                </div>
              ) : null}
            </div>

            {canEdit ? (
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Save Trip Settings
              </Button>
            ) : null}
          </CardContent>
        </form>
      </Card>

      {canDelete ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle className="text-destructive">Danger Zone</CardTitle>
            <CardDescription>
              Owner-only actions for archiving or permanently deleting this trip.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {trip.status !== "archived" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setConfirmArchive(true)}
              >
                <Archive className="h-4 w-4" />
                Archive Trip
              </Button>
            ) : null}
            <Button
              type="button"
              variant="destructive"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete Trip Permanently
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title="Archive this trip?"
        description="Archived trips remain readable for historical expenses and logs, and are moved to the Archived tab."
        confirmLabel="Archive Trip"
        variant="default"
        loading={busyAction}
        onConfirm={handleArchive}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Permanently delete this trip?"
        description="This deletes all ideas, polls, meals, shopping items, expenses, tasks, and activity logs for this trip. This cannot be undone."
        confirmLabel="Delete Forever"
        loading={busyAction}
        onConfirm={handleDelete}
      />
    </div>
  );
}
