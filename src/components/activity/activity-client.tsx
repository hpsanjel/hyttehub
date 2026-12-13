"use client";

import * as React from "react";
import Link from "next/link";
import { History, Search, ShieldCheck } from "lucide-react";
import { formatLabel } from "@/lib/utils";
import { formatTimestamp } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";

interface ActivityData {
  total: number;
  page: number;
  totalPages: number;
  actionTypes: string[];
  members: Array<{ userId: string; name: string }>;
  logs: Array<{
    id: string;
    actorId: string;
    actorNameSnapshot: string;
    actionType: string;
    entityType: string;
    entityId?: string;
    description: string;
    correlationId?: string;
    createdAt: string;
  }>;
}

export function ActivityClient({
  tripId,
  timezone,
  initialSearch,
  initialActor,
  initialAction,
  initialDateFrom,
  initialDateTo,
  data,
}: {
  tripId: string;
  timezone: string;
  initialSearch: string;
  initialActor: string;
  initialAction: string;
  initialDateFrom: string;
  initialDateTo: string;
  data: ActivityData;
}) {
  const buildPageHref = (page: number) => {
    const params = new URLSearchParams();
    if (initialSearch) params.set("search", initialSearch);
    if (initialActor !== "all") params.set("actor", initialActor);
    if (initialAction !== "all") params.set("action", initialAction);
    if (initialDateFrom) params.set("from", initialDateFrom);
    if (initialDateTo) params.set("to", initialDateTo);
    params.set("page", String(page));
    return `/trips/${tripId}/activity?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Activity &amp; Audit Trail</h2>
          <p className="text-sm text-muted-foreground">
            Append-only log of trip actions displayed in {timezone}.
          </p>
        </div>
        <Badge variant="secondary" className="gap-1.5 w-fit">
          <ShieldCheck className="h-3.5 w-3.5" />
          Append-only · {data.total} events
        </Badge>
      </div>

      <form
        method="GET"
        action={`/trips/${tripId}/activity`}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative">
          <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
          <Input
            name="search"
            defaultValue={initialSearch}
            placeholder="Search logs..."
            className="pl-9"
          />
        </div>
        <Select name="actor" defaultValue={initialActor}>
          <option value="all">All members</option>
          {data.members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </Select>
        <Select name="action" defaultValue={initialAction}>
          <option value="all">All actions</option>
          {data.actionTypes.map((a) => (
            <option key={a} value={a}>
              {formatLabel(a)}
            </option>
          ))}
        </Select>
        <Input name="from" type="date" defaultValue={initialDateFrom} title="From date" />
        <div className="flex gap-2">
          <Input name="to" type="date" defaultValue={initialDateTo} title="To date" />
          <Button type="submit" variant="outline">
            Filter
          </Button>
        </div>
      </form>

      {data.logs.length === 0 ? (
        <EmptyState
          icon={History}
          title="No matching activity logs"
          description="Try clearing your filters to view the full trip timeline."
        />
      ) : (
        <Card>
          <CardContent className="divide-y divide-border p-0 sm:px-6">
            {data.logs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 px-4 sm:px-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="text-[11px]">
                      {formatLabel(log.actionType)}
                    </Badge>
                    <span className="text-xs font-medium text-muted-foreground">
                      {log.actorNameSnapshot}
                    </span>
                  </div>
                  <p className="text-sm text-foreground">{log.description}</p>
                </div>
                <div className="text-xs text-muted-foreground shrink-0 text-right">
                  <p>{formatTimestamp(log.createdAt, timezone)}</p>
                  {log.correlationId ? (
                    <p className="font-mono text-[10px] opacity-70">
                      {log.correlationId.slice(0, 8)}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {data.totalPages > 1 ? (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Page {data.page} of {data.totalPages}
          </p>
          <div className="flex gap-2">
            {data.page > 1 ? (
              <Button asChild variant="outline" size="sm">
                <Link href={buildPageHref(data.page - 1)}>Previous</Link>
              </Button>
            ) : null}
            {data.page < data.totalPages ? (
              <Button asChild variant="outline" size="sm">
                <Link href={buildPageHref(data.page + 1)}>Next</Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
