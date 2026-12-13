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

  const navItems = [
    { href: base, label: "Overview", icon: LayoutGrid, exact: true },
    { href: `${base}/ideas`, label: "Ideas & Suggestions", icon: Lightbulb },
    { href: `${base}/polls`, label: "Polls", icon: BarChart3 },
    { href: `${base}/discussions`, label: "Discussions", icon: MessageSquare },
    { href: `${base}/meals`, label: "Meal Planner", icon: UtensilsCrossed },
    { href: `${base}/shopping`, label: "Shopping List", icon: ShoppingCart },
    { href: `${base}/expenses`, label: "Budget & Expenses", icon: Wallet },
    { href: `${base}/tasks`, label: "Tasks", icon: CheckSquare },
    { href: `${base}/packing`, label: "Packing Checklist", icon: Backpack },
    { href: `${base}/files`, label: "Files & Receipts", icon: FolderOpen },
    { href: `${base}/activity`, label: "Activity Log", icon: History },
    { href: `${base}/members`, label: "Members", icon: Users },
    { href: `${base}/settings`, label: "Trip Settings", icon: Settings },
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

        {/* Horizontal scroll nav on mobile/tablet */}
        <nav className="mt-4 flex lg:hidden items-center gap-1.5 overflow-x-auto pb-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted/70 text-foreground/80 hover:bg-muted"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Desktop contextual sidebar + content */}
      <div className="flex gap-6 items-start">
        <aside className="hidden lg:block w-56 shrink-0 rounded-2xl border border-border bg-card p-2.5 sticky top-6">
          <nav className="space-y-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
    </div>
  );
}
