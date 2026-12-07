import { Suspense, type ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { AppShellSkeleton } from "@/components/layout/app-shell-skeleton";
import { getUserDisplayName, requireUser } from "@/lib/auth/dal";
import { getRoomsForUser } from "@/lib/rooms/dal";
import { getCurrentProfile } from "@/lib/settings/dal";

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
  const [rooms, currentProfile] = await Promise.all([
    getRoomsForUser(),
    getCurrentProfile(),
  ]);

  return (
    <AppShell
      user={{
        name: currentProfile?.user.name ?? getUserDisplayName(user),
        email: user.email ?? "",
        avatarUrl: currentProfile?.profile.avatar_url ?? null,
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
