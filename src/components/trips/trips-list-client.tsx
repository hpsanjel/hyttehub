"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, MapPin, Calendar, Users, Loader2, Compass } from "lucide-react";
import { toast } from "sonner";
import { SUPPORTED_CURRENCIES } from "@/constants";
import { createTripAction } from "@/actions/trips";
import { formatDateOnly } from "@/lib/utils/dates";
import { formatCurrency } from "@/lib/utils/money";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";
import { EmptyState } from "@/components/shared/empty-state";

export interface TripSummary {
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
  role: string;
  memberCount: number;
}

export function TripsListClient({ trips }: { trips: TripSummary[] }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [filter, setFilter] = React.useState<"active" | "archived">("active");

  const [name, setName] = React.useState("");
  const [destination, setDestination] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [location, setLocation] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [estimatedBudget, setEstimatedBudget] = React.useState("10000");
  const [currency, setCurrency] = React.useState("NOK");
  const [coverImageUrl, setCoverImageUrl] = React.useState("");
  const [coverImagePublicId, setCoverImagePublicId] = React.useState("");

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await createTripAction({
        name,
        destination,
        description,
        startDate,
        endDate,
        location,
        address,
        estimatedBudget,
        currency,
        coverImageUrl,
        coverImagePublicId,
      });
      if ("error" in res && res.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Trip created!");
      setOpen(false);
      if ("trip" in res && res.trip) {
        router.push(`/trips/${res.trip.id}`);
      } else {
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const displayed = trips.filter((t) =>
    filter === "archived" ? t.status === "archived" : t.status !== "archived"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Trips</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Isolated workspaces for each cabin getaway you organize or join.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-muted p-1">
            <button
              type="button"
              onClick={() => setFilter("active")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                filter === "active" ? "bg-card shadow-xs text-foreground" : "text-muted-foreground"
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setFilter("archived")}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                filter === "archived" ? "bg-card shadow-xs text-foreground" : "text-muted-foreground"
              }`}
            >
              Archived
            </button>
          </div>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4" />
                New Trip
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl">
              <DialogHeader>
                <DialogTitle>Create a Hytte Trip</DialogTitle>
                <DialogDescription>
                  Set up a private workspace for your cabin group. You can invite members
                  after creating the trip.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="trip-name">Trip name</Label>
                    <Input
                      id="trip-name"
                      placeholder="Påske på Hemsedal Hytte"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="destination">Destination</Label>
                    <Input
                      id="destination"
                      placeholder="Hemsedal, Norway"
                      value={destination}
                      onChange={(e) => setDestination(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="location">Cabin / Area</Label>
                    <Input
                      id="location"
                      placeholder="Skarsnuten Fjellandsby"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="startDate">Start date</Label>
                    <Input
                      id="startDate"
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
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
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="estimatedBudget">Estimated budget</Label>
                    <Input
                      id="estimatedBudget"
                      type="text"
                      value={estimatedBudget}
                      onChange={(e) => setEstimatedBudget(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="currency">Currency</Label>
                    <Select
                      id="currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      {SUPPORTED_CURRENCIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="address">Address / Directions</Label>
                    <Input
                      id="address"
                      placeholder="Fjellvegen 42, 3560 Hemsedal"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Cabin info, ski passes, key codes, or house notes..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label>Cover photo (optional)</Label>
                    <CloudinaryUploader
                      category="cover"
                      accept="image/*"
                      label="Upload cover image"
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
                </div>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    Create Trip
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {displayed.length === 0 ? (
        <EmptyState
          icon={Compass}
          title={filter === "archived" ? "No archived trips" : "No trips yet"}
          description={
            filter === "archived"
              ? "Completed trips you archive will appear here for future reference."
              : "Start planning your next cabin trip by clicking New Trip."
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {displayed.map((trip) => (
            <Link key={trip.id} href={`/trips/${trip.id}`} className="group">
              <Card className="h-full overflow-hidden transition-all group-hover:border-primary/50 group-hover:shadow-md">
                {trip.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={trip.coverImageUrl}
                    alt={trip.name}
                    className="h-36 w-full object-cover"
                  />
                ) : (
                  <div className="h-20 bg-secondary/70 px-5 flex items-center justify-between">
                    <Badge variant="default" className="capitalize">
                      {trip.status}
                    </Badge>
                    <Badge variant="outline" className="capitalize">
                      {trip.role}
                    </Badge>
                  </div>
                )}
                <CardHeader className="pb-2">
                  <CardTitle className="text-base group-hover:text-primary transition-colors">
                    {trip.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{trip.destination}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {formatDateOnly(trip.startDate)} – {formatDateOnly(trip.endDate)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {trip.memberCount} members
                    </span>
                    <span className="font-medium text-foreground">
                      {formatCurrency(trip.estimatedBudgetMinor, trip.currency)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
