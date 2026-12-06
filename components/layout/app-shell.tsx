"use client";

import {
  CalendarRange,
  LayoutDashboard,
  LogOut,
  ReceiptText,
  Scale,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { Logo } from "@/components/shared/logo";
import { RoomSwitcher, type RoomOption } from "@/components/rooms/room-switcher";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import { cn, getInitials } from "@/lib/utils";

type ShellUser = {
  name: string;
  email: string;
};

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  ready: boolean;
  phaseNote: string;
};

function roomPath(roomId: string | undefined, suffix = "") {
  return roomId ? `/rooms/${roomId}${suffix}` : "/dashboard";
}

function buildNavigation(activeRoom: RoomOption | undefined): NavItem[] {
  const hasRoom = Boolean(activeRoom);
  const id = activeRoom?.id;

  return [
    {
      label: "Overview",
      href: hasRoom ? `/rooms/${id}` : "/dashboard",
      icon: LayoutDashboard,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
    },
    {
      label: "Expenses",
      href: roomPath(id, "/expenses"),
      icon: ReceiptText,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
    },
    {
      label: "Balances",
      href: roomPath(id, "/balances"),
      icon: Scale,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
    },
    {
      label: "Settlements",
      href: roomPath(id, "/settlements"),
      icon: Wallet,
      ready: false,
      phaseNote: "Coming in the settlements phase",
    },
    {
      label: "Members",
      href: roomPath(id, "/members"),
      icon: Users,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
    },
    {
      label: "Cycles",
      href: roomPath(id, "/cycles"),
      icon: CalendarRange,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
    },
  ];
}

function AppShell({
  user,
  rooms,
  children,
}: {
  user: ShellUser;
  rooms: RoomOption[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const routeRoomMatch = pathname.match(/^\/rooms\/([^/]+)/);
  const routeRoomId =
    routeRoomMatch && routeRoomMatch[1] !== "new"
      ? routeRoomMatch[1]
      : undefined;

  const activeRoom = routeRoomId
    ? rooms.find((room) => room.id === routeRoomId)
    : rooms[0];

  const navigation = buildNavigation(activeRoom);
  const hasUnavailableItems = navigation.some((item) => !item.ready);

  function isActive(item: NavItem) {
    if (!item.ready) return false;
    if (item.label === "Overview") {
      return pathname === item.href;
    }

    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return (
    <div className="flex min-h-svh">
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r border-border bg-card lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link href="/dashboard" aria-label="FlatMate dashboard">
            <Logo />
          </Link>
        </div>

        <div className="space-y-2 px-3 py-4">
          <p className="px-1 text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
            Current room
          </p>
          <RoomSwitcher rooms={rooms} currentRoomId={activeRoom?.id} />
        </div>

        <nav className="flex-1 space-y-0.5 px-3" aria-label="Room navigation">
          {navigation.map((item) =>
            item.ready ? (
              <Link
                key={item.label}
                href={item.href}
                aria-current={isActive(item) ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors",
                  isActive(item)
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
              </Link>
            ) : (
              <span
                key={item.label}
                aria-disabled="true"
                className="flex cursor-not-allowed items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium text-muted-foreground/60"
                title={item.phaseNote}
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
                <Badge variant="outline" className="ml-auto">
                  Soon
                </Badge>
              </span>
            ),
          )}
        </nav>

        <div className="space-y-2 border-t border-border p-3">
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
              {getInitials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>

          <form action={signOut}>
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground"
            >
              <LogOut aria-hidden />
              Sign out
            </Button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/85 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3 lg:hidden">
            <Link
              href="/dashboard"
              aria-label="FlatMate dashboard"
              className="shrink-0"
            >
              <Logo showWordmark={false} />
            </Link>
            <span className="hidden text-sm font-semibold sm:inline">
              FlatMate
            </span>
            <div className="min-w-0 flex-1">
              <RoomSwitcher
                rooms={rooms}
                currentRoomId={activeRoom?.id}
                className="max-w-56 border-0 bg-transparent px-1 py-1 hover:bg-muted"
              />
            </div>
          </div>

          <div className="hidden text-sm text-muted-foreground lg:block">
            Shared expenses, settled simply
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:inline">
              {user.name}
            </span>
            <span className="flex size-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
              {getInitials(user.name)}
            </span>
            <form action={signOut} className="lg:hidden">
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Sign out"
              >
                <LogOut aria-hidden />
              </Button>
            </form>
          </div>
        </header>

        {activeRoom ? (
          <div className="sticky top-16 z-10 border-b border-border bg-background/90 px-4 backdrop-blur lg:hidden">
            <nav
              className="flex items-center gap-1 overflow-x-auto py-2"
              aria-label="Room navigation"
            >
              {navigation
                .filter((item) => item.ready)
                .map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    aria-current={isActive(item) ? "page" : undefined}
                    className={cn(
                      "flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors",
                      isActive(item)
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    <item.icon className="size-3.5" aria-hidden />
                    {item.label}
                  </Link>
                ))}
              {hasUnavailableItems ? (
                <span className="ml-auto shrink-0 pr-1 text-[11px] text-muted-foreground">
                  More soon
                </span>
              ) : null}
            </nav>
          </div>
        ) : null}

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export { AppShell };
