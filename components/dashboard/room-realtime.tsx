"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

type LiveStatus = "connecting" | "live" | "offline";

const FILTERED_TABLES = [
  { table: "rooms", filter: (roomId: string) => `id=eq.${roomId}` },
  { table: "room_members", filter: (roomId: string) => `room_id=eq.${roomId}` },
  { table: "expense_cycles", filter: (roomId: string) => `room_id=eq.${roomId}` },
  { table: "expenses", filter: (roomId: string) => `room_id=eq.${roomId}` },
  {
    table: "opening_balances",
    filter: (roomId: string) => `room_id=eq.${roomId}`,
  },
  { table: "settlements", filter: (roomId: string) => `room_id=eq.${roomId}` },
] as const;

/**
 * Subscribes the current room dashboard to Supabase Realtime.
 *
 * Events are only used as a signal: the page always re-reads authoritative
 * data through `router.refresh()` instead of trusting the change payload.
 * Refreshes are debounced because one expense write can emit several row
 * events, and they also run on reconnect and when a background tab becomes
 * visible so stale data is replaced without a manual reload.
 *
 * `settlement_payments` has no `room_id`, so it is subscribed without a filter.
 * RLS still limits delivered rows to rooms the signed-in user belongs to.
 */
export function RoomRealtime({ roomId }: { roomId: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const refreshTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasSubscribed = useRef(false);

  useEffect(() => {
    let active = true;

    const supabase = (() => {
      try {
        return createClient();
      } catch {
        return null;
      }
    })();

    if (!supabase) {
      // Defer so the effect body never triggers a synchronous re-render.
      const timer = setTimeout(() => {
        if (active) setStatus("offline");
      }, 0);

      return () => {
        active = false;
        clearTimeout(timer);
      };
    }

    function scheduleRefresh() {
      if (refreshTimer.current) clearTimeout(refreshTimer.current);

      refreshTimer.current = setTimeout(() => {
        router.refresh();
      }, 350);
    }

    const channel = supabase.channel(`room-realtime:${roomId}`);

    for (const { table, filter } of FILTERED_TABLES) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: filter(roomId) },
        scheduleRefresh,
      );
    }

    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "settlement_payments" },
      scheduleRefresh,
    );

    channel.subscribe((nextStatus) => {
      if (!active) return;

      if (nextStatus === "SUBSCRIBED") {
        // The first subscription is the page load itself; a later one means
        // the socket reconnected, so replace anything missed while offline.
        if (hasSubscribed.current) scheduleRefresh();
        hasSubscribed.current = true;
        setStatus("live");
        return;
      }

      if (
        nextStatus === "CHANNEL_ERROR" ||
        nextStatus === "TIMED_OUT" ||
        nextStatus === "CLOSED"
      ) {
        setStatus("offline");
        return;
      }

      setStatus("connecting");
    });

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") scheduleRefresh();
    }

    function handleOnline() {
      scheduleRefresh();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("online", handleOnline);

    return () => {
      active = false;
      if (refreshTimer.current) clearTimeout(refreshTimer.current);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("online", handleOnline);
      supabase.removeChannel(channel);
    };
  }, [roomId, router]);

  const label =
    status === "live"
      ? "Live"
      : status === "offline"
        ? "Reconnecting"
        : "Connecting";

  return (
    <Badge
      variant={status === "live" ? "success" : "outline"}
      className="gap-1.5"
      aria-live="polite"
      title="This dashboard refreshes automatically when flatmates update the room."
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "live"
            ? "bg-success"
            : status === "offline"
              ? "bg-warning"
              : "bg-muted-foreground",
        )}
        aria-hidden
      />
      {label}
    </Badge>
  );
}
