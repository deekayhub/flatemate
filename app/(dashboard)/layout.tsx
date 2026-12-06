import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { getUserDisplayName, requireUser } from "@/lib/auth/dal";
import { getRoomsForUser } from "@/lib/rooms/dal";

export const instant = false;

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const rooms = await getRoomsForUser();

  return (
    <AppShell
      user={{
        name: getUserDisplayName(user),
        email: user.email ?? "",
      }}
      rooms={rooms.map((room) => ({
        id: room.id,
        name: room.name,
        role: room.role,
      }))}
    >
      {children}
    </AppShell>
  );
}
