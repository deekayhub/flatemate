import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Home, Link2, Plus, Users } from "lucide-react";
import { redirect } from "next/navigation";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SchemaNotice } from "@/components/shared/schema-notice";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser, getUserDisplayName } from "@/lib/auth/dal";
import { getRoomsForUser, isDatabaseReady } from "@/lib/rooms/dal";

export default function DashboardPage() {
  return (
    <>
      <PageHeader
        title="Overview"
        description="Your rooms, flatmates and shared expenses."
      />

      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </>
  );
}

async function DashboardContent() {
  const [rooms, databaseReady] = await Promise.all([
    getRoomsForUser(),
    isDatabaseReady(),
  ]);

  if (!databaseReady) {
    return <SchemaNotice />;
  }

  if (rooms.length > 0) {
    redirect(`/rooms/${rooms[0].id}`);
  }

  const user = await getCurrentUser();
  const name = getUserDisplayName(user);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Home className="size-4 text-muted-foreground" aria-hidden />
            Set up your room
          </CardTitle>
          <CardDescription>
            Welcome, {name}. A room is where you and your flatmates share
            expenses, balances and settlements. Create one to get started.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <EmptyState
            icon={Plus}
            title="No room yet"
            description="Create a room, set its first expense cycle and invite your flatmates. Once everyone has joined you can start adding expenses."
            action={
              <Button asChild>
                <Link href="/rooms/new">
                  Create your room
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
            }
          />
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader>
          <CardTitle>Joining someone else?</CardTitle>
          <CardDescription>
            Invitation links are the only way into an existing room.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Link2 className="size-4" aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium">Open the invite link</p>
              <p className="text-sm text-muted-foreground">
                Your flatmate shares a secure link. Sign in or create an
                account, then accept the invitation.
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <Users className="size-4" aria-hidden />
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium">Room capacity is enforced</p>
              <p className="text-sm text-muted-foreground">
                Links stop working when the room is full, the invite expires or
                the owner revokes it.
              </p>
            </div>
          </div>

          <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
            Creating a room makes you its owner. You can create more than one
            room and switch between them from the sidebar.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Skeleton className="h-80 rounded-xl lg:col-span-2" />
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}
