"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Trees,
  LayoutDashboard,
  Map,
  Bell,
  Settings,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type { AuthenticatedUser } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { InstallAppButton, usePwa } from "@/components/pwa/pwa-provider";

interface AppShellProps {
  user: AuthenticatedUser;
  initialUnreadCount: number;
  children: React.ReactNode;
}

const MAIN_NAV = [
  { href: "/dashboard", label: "Dashboard", mobileLabel: "Home", icon: LayoutDashboard },
  { href: "/trips", label: "My Trips", mobileLabel: "Trips", icon: Map },
  { href: "/notifications", label: "Notifications", mobileLabel: "Alerts", icon: Bell },
  { href: "/settings", label: "Settings", mobileLabel: "Settings", icon: Settings },
];

export function AppShell({
  user,
  initialUnreadCount,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = React.useState(false);
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount);
  const { canShowInstall, bannerDismissed, dismissBanner, triggerInstall } = usePwa();

  // Inside a specific trip workspace, TripShell provides the 5-item mobile bottom bar.
  const isInsideTrip = /^\/trips\/[^/]+/.test(pathname);

  React.useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/api/notifications?limit=1", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = (await res.json()) as { unreadCount?: number };
        if (active && typeof data.unreadCount === "number") {
          setUnreadCount(data.unreadCount);
        }
      } catch {
        // Ignore transient polling failures
      }
    };

    const interval = setInterval(poll, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out");
    router.push("/login");
    router.refresh();
  }

  const desktopNavContent = (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2 pt-1">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-semibold text-primary"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary text-primary-foreground shrink-0">
              <Trees className="h-4 w-4" />
            </span>
            {!collapsed ? <span className="text-base">HytteHub</span> : null}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="space-y-1">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/80 hover:bg-muted hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed ? <span>{item.label}</span> : null}
                </span>
                {item.href === "/notifications" && unreadCount > 0 ? (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      active
                        ? "bg-primary-foreground text-primary"
                        : "bg-accent text-accent-foreground"
                    )}
                  >
                    {unreadCount}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-border pt-3 space-y-2">
        {canShowInstall && !collapsed ? (
          <InstallAppButton
            variant="secondary"
            size="sm"
            className="w-full justify-start"
            label="Install App"
          />
        ) : null}

        <Link
          href="/settings"
          className="flex items-center gap-2.5 rounded-xl px-2 py-2 hover:bg-muted transition-colors"
        >
          <Avatar src={user.avatarUrl} name={user.name} size="sm" />
          {!collapsed ? (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          ) : null}
        </Link>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          className={cn(
            "w-full justify-start text-muted-foreground hover:text-destructive",
            collapsed && "justify-center px-0"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed ? <span>Sign out</span> : null}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          "hidden lg:block border-r border-border bg-card shrink-0 transition-all duration-200 sticky top-0 h-screen",
          collapsed ? "w-16" : "w-60"
        )}
      >
        {desktopNavContent}
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-border bg-card/95 backdrop-blur-xs px-4 h-14">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-semibold text-primary"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Trees className="h-4 w-4" />
            </span>
            <span>HytteHub</span>
          </Link>

          <div className="flex items-center gap-1.5">
            <InstallAppButton
              variant="secondary"
              size="sm"
              label="Install"
              className="h-8 px-2.5 text-xs"
            />
            <Link
              href="/notifications"
              className="relative rounded-lg p-2 text-foreground hover:bg-muted"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 ? (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent ring-2 ring-card" />
              ) : null}
            </Link>
            <Link
              href="/settings"
              className="rounded-full p-0.5 hover:ring-2 hover:ring-primary/30 transition-all"
              aria-label="Profile and settings"
            >
              <Avatar src={user.avatarUrl} name={user.name} size="sm" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-8 max-w-7xl w-full mx-auto">
          {canShowInstall && !bannerDismissed ? (
            <div className="lg:hidden mb-4 flex items-center justify-between gap-3 rounded-2xl border border-primary/20 bg-secondary/60 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                  <Download className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-foreground truncate">
                    Get the HytteHub app
                  </p>
                  <p className="text-muted-foreground truncate">
                    Install to your home screen for quick cabin access
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  className="h-8 px-3 text-xs"
                  onClick={() => void triggerInstall()}
                >
                  Install
                </Button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  aria-label="Dismiss install banner"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}

          {children}
        </main>
      </div>

      {/* Global 4-item mobile bottom navigation (shown outside trip detail pages) */}
      {!isInsideTrip ? (
        <nav
          aria-label="Mobile main navigation"
          className="lg:hidden fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-4 h-16 max-w-md mx-auto px-2">
            {MAIN_NAV.map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors",
                    active
                      ? "text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span
                    className={cn(
                      "relative flex items-center justify-center rounded-full px-3.5 py-1 transition-colors",
                      active ? "bg-secondary text-primary" : ""
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.href === "/notifications" && unreadCount > 0 ? (
                      <span className="absolute -right-0.5 -top-0.5 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-accent text-accent-foreground text-[10px] font-bold leading-none">
                        {unreadCount > 99 ? "99+" : unreadCount}
                      </span>
                    ) : null}
                  </span>
                  <span>{item.mobileLabel}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
