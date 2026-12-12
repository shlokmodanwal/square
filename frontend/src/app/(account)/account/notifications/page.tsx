"use client";

import { Bell, CheckCheck } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/hooks/useAuth";

export default function AccountNotificationsPage() {
  const [page, setPage] = useState(1);
  const { data: notifRes, isLoading, isError, refetch } = useNotifications(page);
  const markReadMutation = useMarkNotificationRead();
  const markAllMutation = useMarkAllNotificationsRead();

  const items = notifRes?.data ?? [];
  const pagination = notifRes?.meta?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-square-secondary">
            Inbox
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">
            Notifications
          </h1>
        </div>
        {items.some((n) => !n.is_read) ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            disabled={markAllMutation.isPending}
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        ) : null}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : isError ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-8 text-center text-sm text-square-secondary">
          <p>Could not load notifications right now.</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-4"
            onClick={() => refetch()}
          >
            Retry
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-[2px] border border-square-primary/12 bg-square-card p-10 text-center">
          <Bell className="mx-auto h-8 w-8 text-square-secondary" />
          <p className="mt-3 text-sm text-square-secondary">
            You are all caught up — no notifications right now.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-[2px] border border-square-primary/12 bg-square-card/70 p-4 sm:flex-row sm:items-start sm:gap-4 sm:p-5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.is_read ? <Badge variant="accent">New</Badge> : null}
                    <p className="font-display text-base font-semibold">
                      {item.title}
                    </p>
                    <span className="font-mono text-[11px] text-square-muted">
                      {new Date(item.created_at).toLocaleString("en-IN")}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-square-secondary">
                    {item.body}
                  </p>
                </div>
                {!item.is_read ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={markReadMutation.isPending}
                    onClick={() => markReadMutation.mutate(item.id)}
                    className="self-start sm:shrink-0"
                  >
                    Mark Read
                  </Button>
                ) : null}
              </div>
            ))}
          </div>

          {pagination && pagination.total_pages > 1 ? (
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= pagination.total_pages}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
