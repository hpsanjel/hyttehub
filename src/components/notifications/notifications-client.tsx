"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { formatTimestamp } from "@/lib/utils/dates";

export interface NotificationItem {
  id: string;
  tripId?: string;
  type: string;
  title: string;
  message: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export function NotificationsClient({
  initialItems,
  timezone,
}: {
  initialItems: NotificationItem[];
  timezone: string;
}) {
  const [items, setItems] = React.useState(initialItems);
  const unreadCount = items.filter((i) => !i.read).length;

  async function markAllRead() {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAll: true }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((item) => ({ ...item, read: true })));
      toast.success("All notifications marked as read");
    }
  }

  async function markRead(id: string) {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: id }),
    });
    if (res.ok) {
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item))
      );
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Updates across your hytte trips ({unreadCount} unread).
          </p>
        </div>
        {unreadCount > 0 ? (
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Mark all as read
          </Button>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="All caught up"
          description="When teammates invite you, assign tasks, mention you, or log expenses, updates will appear here."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((item) => (
            <Card
              key={item.id}
              className={item.read ? "opacity-80" : "border-primary/40 bg-secondary/20"}
            >
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.read ? <Badge variant="accent">New</Badge> : null}
                    <span className="font-semibold text-sm">{item.title}</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{item.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatTimestamp(item.createdAt, timezone)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!item.read ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markRead(item.id)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                  <Button asChild variant="outline" size="sm">
                    <Link href={item.link}>
                      Open
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
