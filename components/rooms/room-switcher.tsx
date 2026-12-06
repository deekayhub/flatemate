"use client";

import { Check, ChevronsUpDown, Home, Plus } from "lucide-react";
import Link from "next/link";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type RoomOption = {
  id: string;
  name: string;
  role: "owner" | "member";
};

export function RoomSwitcher({
  rooms,
  currentRoomId,
  className,
}: {
  rooms: RoomOption[];
  currentRoomId?: string;
  className?: string;
}) {
  const currentRoom = rooms.find((room) => room.id === currentRoomId);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg border border-border bg-card px-2.5 py-2 text-left transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
            className,
          )}
          aria-label="Switch room"
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
            <Home className="size-3.5" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {currentRoom?.name ?? "No room yet"}
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {currentRoom
                ? currentRoom.role === "owner"
                  ? "You own this room"
                  : "Room member"
                : "Create or join a room"}
            </span>
          </span>
          <ChevronsUpDown
            className="size-3.5 shrink-0 text-muted-foreground"
            aria-hidden
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Your rooms</DropdownMenuLabel>

        {rooms.length === 0 ? (
          <p className="px-2 py-2 text-xs text-muted-foreground">
            You are not a member of a room yet.
          </p>
        ) : (
          rooms.map((room) => (
            <DropdownMenuItem key={room.id} asChild>
              <Link href={`/rooms/${room.id}`} className="cursor-pointer">
                <Home className="size-4 text-muted-foreground" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{room.name}</span>
                {room.id === currentRoomId ? (
                  <Check className="size-4" aria-label="Current room" />
                ) : null}
              </Link>
            </DropdownMenuItem>
          ))
        )}

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/rooms/new" className="cursor-pointer">
            <Plus className="size-4" aria-hidden />
            Create a room
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
