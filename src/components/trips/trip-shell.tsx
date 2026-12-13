"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  Lightbulb,
  BarChart3,
  MessageSquare,
  UtensilsCrossed,
  ShoppingCart,
  Wallet,
  CheckSquare,
  Backpack,
  FolderOpen,
  History,
  Users,
  Settings,
  ArrowLeft,
  Calendar,
  MapPin,
  MoreHorizontal,
  X,
  Map,
  LayoutDashboard,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDateOnly } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";

interface TripShellProps {
  trip: {
    id: string;
    name: string;
    destination: string;
    startDate: string;
    endDate: string;
    status: string;
  };
  role: string;
  children: React.ReactNode;
}

export function TripShell({ trip, role, children }: TripShellProps) {
  const pathname = usePathname();
  const base = `/trips/${trip.id}`;
  const [moreOpenPath, setMoreOpenPath] = React.useState<string | null>(null);
  const moreOpen = moreOpenPath === pathname;

  const navItems = [
    { href: base, label: "Overview", shortLabel: "Overview", icon: LayoutGrid, exact: true, group: "overview" as const },
    { href: `${base}/ideas`, label: "Ideas & Suggestions", shortLabel: "Ideas", icon: Lightbulb, group: "plan" as const },
    { href: `${base}/polls`, label: "Polls", shortLabel: "Polls", icon: BarChart3, group: "plan" as const },
    { href: `${base}/discussions`, label: "Discussions", shortLabel: "Discussions", icon: MessageSquare, group: "plan" as const },
    { href: `${base}/meals`, label: "Meal Planner", shortLabel: "Meals", icon: UtensilsCrossed, group: "food" as const },
    { href: `${base}/shopping`, label: "Shopping List", shortLabel: "Shopping", icon: ShoppingCart, group: "food" as const },
    { href: `${base}/expenses`, label: "Budget & Expenses", shortLabel: "Expenses", icon: Wallet, group: "expenses" as const },
    { href: `${base}/files`, label: "Files & Receipts", shortLabel: "Files", icon: FolderOpen, group: "expenses" as const },
    { href: `${base}/tasks`, label: "Tasks", shortLabel: "Tasks", icon: CheckSquare, group: "more" as const },
    { href: `${base}/packing`, label: "Packing Checklist", shortLabel: "Packing", icon: Backpack, group: "more" as const },
    { href: `${base}/activity`, label: "Activity Log", shortLabel: "Activity", icon: History, group: "more" as const },
    { href: `${base}/members`, label: "Members", shortLabel: "Members", icon: Users, group: "more" as const },
    { href: `${base}/settings`, label: "Trip Settings", shortLabel: "Settings", icon: Settings, group: "more" as const },
  ];

  // Preserve original desktop sidebar ordering
  const desktopNavItems = [
    navItems[0], // Overview
    navItems[1], // Ideas & Suggestions
    navItems[2], // Polls
    navItems[3], // Discussions
    navItems[4], // Meal Planner
    navItems[5], // Shopping List
    navItems[6], // Budget & Expenses
    navItems[8], // Tasks
    navItems[9], // Packing Checklist
    navItems[7], // Files & Receipts
    navItems[10], // Activity Log
    navItems[11], // Members
    navItems[12], // Trip Settings
  ];

  const isRouteActive = (item: (typeof navItems)[number]) =>
    item.exact
      ? pathname === item.href
      : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const activeItem = navItems.find(isRouteActive) ?? navItems[0];
  const activeGroup = activeItem.group;
  const groupSubItems =
    activeGroup === "overview"
      ? []
      : navItems.filter((item) => item.group === activeGroup);

  const moreItems = navItems.filter((item) => item.group === "more");

  const mobileMainMenus = [
    {
      key: "overview" as const,
      label: "Overview",
      href: base,
      icon: LayoutGrid,
      active: activeGroup === "overview",
    },
    {
      key: "plan" as const,
      label: "Plan",
      href: `${base}/ideas`,
      icon: MessageSquare,
      active: activeGroup === "plan",
    },
    {
      key: "food" as const,
      label: "Food",
      href: `${base}/meals`,
      icon: UtensilsCrossed,
      active: activeGroup === "food",
    },
    {
      key: "expenses" as const,
      label: "Expenses",
      href: `${base}/expenses`,
      icon: Wallet,
      active: activeGroup === "expenses",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Contextual Trip Header */}
      <div className="rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Link
                href="/trips"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Trips
              </Link>
              <span className="text-muted-foreground">/</span>
              <Badge variant="secondary" className="capitalize text-[11px]">
                {trip.status}
              </Badge>
              <Badge variant="outline" className="capitalize text-[11px]">
                {role}
              </Badge>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              {trip.name}
            </h1>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {trip.destination}
              </span>
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                {formatDateOnly(trip.startDate)} – {formatDateOnly(trip.endDate)}
              </span>
            </div>
          </div>
        </div>

        {/* Contextual mobile sub-menu (only shown for grouped sections) */}
        {groupSubItems.length > 1 ? (
          <nav
            aria-label="Section navigation"
            className="mt-4 flex lg:hidden items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {groupSubItems.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "bg-muted/70 text-foreground/80 hover:bg-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  {item.shortLabel}
                </Link>
              );
            })}
          </nav>
        ) : null}
      </div>

      {/* Desktop contextual sidebar + content */}
      <div className="flex gap-6 items-start">
        <aside className="hidden lg:block w-56 shrink-0 rounded-2xl border border-border bg-card p-2.5 sticky top-6">
          <nav className="space-y-0.5">
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-secondary text-primary font-semibold"
                      : "text-foreground/75 hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex-1 min-w-0">{children}</div>
      </div>

      {/* Mobile "More" bottom sheet for Tasks, Packing, Activity, Members, Settings */}
      {moreOpen ? (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="More trip sections"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setMoreOpenPath(null)}
          />
          <div className="relative z-10 rounded-t-3xl border-t border-border bg-card px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl max-h-[82vh] overflow-y-auto">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="min-w-0">
                <p className="text-xs font-medium text-muted-foreground">Trip workspace</p>
                <p className="text-sm font-semibold truncate">{trip.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpenPath(null)}
                className="rounded-xl p-2 text-muted-foreground hover:bg-muted"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 py-4">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpenPath(null)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl border p-3 text-sm font-medium transition-colors",
                      active
                        ? "border-primary bg-secondary text-primary font-semibold"
                        : "border-border bg-background/60 text-foreground hover:bg-muted"
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-primary"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="truncate">{item.shortLabel}</span>
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-border pt-3 grid grid-cols-2 gap-2">
              <Link
                href="/trips"
                onClick={() => setMoreOpenPath(null)}
                className="flex items-center justify-center gap-2 rounded-xl bg-muted/70 px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <Map className="h-3.5 w-3.5 text-primary" />
                All Trips
              </Link>
              <Link
                href="/dashboard"
                onClick={() => setMoreOpenPath(null)}
                className="flex items-center justify-center gap-2 rounded-xl bg-muted/70 px-3 py-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <LayoutDashboard className="h-3.5 w-3.5 text-primary" />
                Dashboard
              </Link>
            </div>
          </div>
        </div>
      ) : null}

      {/* Mobile 5-item Trip Bottom Navigation */}
      <nav
        aria-label="Trip mobile navigation"
        className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto px-1">
          {mobileMainMenus.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors",
                  item.active
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full px-3 py-1 transition-colors",
                    item.active ? "bg-secondary text-primary" : ""
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{item.label}</span>
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() =>
              setMoreOpenPath((prev) => (prev === pathname ? null : pathname))
            }
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors cursor-pointer",
              activeGroup === "more" || moreOpen
                ? "text-primary font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
            aria-expanded={moreOpen}
          >
            <span
              className={cn(
                "flex items-center justify-center rounded-full px-3 py-1 transition-colors",
                activeGroup === "more" || moreOpen ? "bg-secondary text-primary" : ""
              )}
            >
              <MoreHorizontal className="h-4 w-4" />
            </span>
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
