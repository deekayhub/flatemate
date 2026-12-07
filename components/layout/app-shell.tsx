"use client";

import {
  CalendarRange,
  LayoutDashboard,
  MoreHorizontal,
  ReceiptText,
  Scale,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { UserMenu } from "@/components/layout/user-menu";
import { Logo } from "@/components/shared/logo";
import { UserAvatar } from "@/components/shared/user-avatar";
import { RoomSwitcher, type RoomOption } from "@/components/rooms/room-switcher";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

type ShellUser = {
  name: string;
  email: string;
  avatarUrl?: string | null;
};

type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  ready: boolean;
  phaseNote: string;
  mobile: "tab" | "more";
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
      mobile: "tab",
    },
    {
      label: "Expenses",
      href: roomPath(id, "/expenses"),
      icon: ReceiptText,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
      mobile: "tab",
    },
    {
      label: "Balances",
      href: roomPath(id, "/balances"),
      icon: Scale,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
      mobile: "tab",
    },
    {
      label: "Settlements",
      href: roomPath(id, "/settlements"),
      icon: Wallet,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
      mobile: "tab",
    },
    {
      label: "Members",
      href: roomPath(id, "/members"),
      icon: Users,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
      mobile: "more",
    },
    {
      label: "Cycles",
      href: roomPath(id, "/cycles"),
      icon: CalendarRange,
      ready: hasRoom,
      phaseNote: "Create or join a room first",
      mobile: "more",
    },
    {
      label: "Settings",
      href: "/settings/profile",
      icon: Settings,
      ready: true,
      phaseNote: "Manage your account",
      mobile: "more",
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
  const mobileTabs = navigation.filter((item) => item.mobile === "tab");
  const moreNavigation = navigation.filter((item) => item.mobile === "more");

  function isActive(item: NavItem) {
    if (!item.ready) return false;
    if (item.label === "Overview") {
      return pathname === item.href;
    }

    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  const moreActive = moreNavigation.some(isActive);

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

        <div className="border-t border-border p-3">
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <UserAvatar name={user.name} avatarUrl={user.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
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
            <UserMenu user={user} />
          </div>
        </header>

        {activeRoom ? (
          <nav
            aria-label="Room navigation"
            className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden"
          >
            <div className="mx-auto grid max-w-md grid-cols-5 items-stretch gap-0.5 px-1 pt-1">
              {mobileTabs.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-current={isActive(item) ? "page" : undefined}
                  className={cn(
                    "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-medium transition-colors",
                    isActive(item)
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <item.icon className="size-5" aria-hidden />
                  <span className="w-full truncate text-center">
                    {item.label}
                  </span>
                </Link>
              ))}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    aria-label="More room navigation"
                    className={cn(
                      "flex min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[10px] font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
                      moreActive
                        ? "text-primary"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <MoreHorizontal className="size-5" aria-hidden />
                    <span className="w-full truncate text-center">More</span>
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  side="top"
                  align="end"
                  sideOffset={8}
                  className="w-48"
                >
                  {moreNavigation.map((item) => (
                    <DropdownMenuItem key={item.label} asChild>
                      <Link
                        href={item.href}
                        aria-current={isActive(item) ? "page" : undefined}
                        className="cursor-pointer"
                      >
                        <item.icon
                          className="size-4 text-muted-foreground"
                          aria-hidden
                        />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </nav>
        ) : null}

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 px-4 py-6 pb-[calc(6rem_+_env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}

export { AppShell };
