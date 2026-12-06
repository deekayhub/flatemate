import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Home,
  Link2Off,
  Users,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { AcceptInvitationForm } from "@/components/rooms/accept-invitation-form";
import { Logo } from "@/components/shared/logo";
import { SetupNotice } from "@/components/auth/setup-notice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCurrentUser } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { getInvitationPreview } from "@/lib/rooms/dal";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { InvitationPreview } from "@/types/database";

export const instant = false;

export default function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
      <Link href="/" aria-label="FlatMate home">
        <Logo />
      </Link>

      <div className="w-full max-w-md">
        <Suspense fallback={<InviteSkeleton />}>
          <InviteContent params={params} />
        </Suspense>
      </div>

      <p className="text-xs text-muted-foreground">
        Shared expenses, settled simply.
      </p>
    </div>
  );
}

async function InviteContent({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  if (!isSupabaseConfigured()) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Connect Supabase</CardTitle>
          <CardDescription>
            Invitations need a configured Supabase project.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SetupNotice />
        </CardContent>
      </Card>
    );
  }

  const { token } = await params;
  const [preview, user] = await Promise.all([
    getInvitationPreview(token),
    getCurrentUser(),
  ]);

  if (!preview) {
    return <InvalidInvite />;
  }

  return <InviteCard preview={preview} token={token} signedInEmail={user?.email} />;
}

function InviteCard({
  preview,
  token,
  signedInEmail,
}: {
  preview: InvitationPreview;
  token: string;
  signedInEmail?: string;
}) {
  const unavailableReason = getUnavailableReason(preview);

  return (
    <Card>
      <CardHeader>
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <Badge variant={preview.accepting ? "success" : "warning"}>
            {preview.accepting ? (
              <CheckCircle2 aria-hidden />
            ) : (
              <Link2Off aria-hidden />
            )}
            {preview.accepting ? "Invitation valid" : "Not accepting joins"}
          </Badge>
          <Badge variant="outline">
            <Users aria-hidden />
            {preview.member_count} of {preview.max_members} members
          </Badge>
        </div>

        <CardTitle className="text-xl">{preview.room_name}</CardTitle>
        <CardDescription>
          {preview.room_description ??
            "You have been invited to join this room on FlatMate."}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="space-y-2.5 rounded-lg border border-border bg-muted/40 p-3 text-sm">
          <div className="flex items-center gap-2">
            <Home className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Invited by</span>
            <span className="ml-auto font-medium">{preview.owner_name}</span>
          </div>
          <div className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Room capacity</span>
            <span className="ml-auto font-medium">
              {preview.member_count} / {preview.max_members}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <CalendarClock className="size-4 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Link expires</span>
            <span className="ml-auto font-medium">
              {formatDateTime(preview.expires_at)}
            </span>
          </div>
        </div>

        {unavailableReason ? (
          <div className="rounded-lg border border-warning/30 bg-warning/5 p-3 text-sm text-muted-foreground">
            {unavailableReason}
          </div>
        ) : null}

        {preview.accepting ? (
          signedInEmail ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Signed in as{" "}
                <span className="font-medium text-foreground">
                  {signedInEmail}
                </span>
                .
              </p>
              <AcceptInvitationForm token={token} />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                Sign in or create an account to accept this invitation. You
                will be brought straight back here.
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button asChild className="flex-1">
                  <Link
                    href={`/login?next=${encodeURIComponent(
                      `/invite/${token}`,
                    )}`}
                  >
                    Sign in
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
                <Button asChild variant="outline" className="flex-1">
                  <Link
                    href={`/register?next=${encodeURIComponent(
                      `/invite/${token}`,
                    )}`}
                  >
                    Create account
                  </Link>
                </Button>
              </div>
            </div>
          )
        ) : null}
      </CardContent>

      <CardFooter className="justify-center text-xs text-muted-foreground">
        <Link href="/" className="font-medium text-primary hover:underline">
          What is FlatMate?
        </Link>
      </CardFooter>
    </Card>
  );
}

function getUnavailableReason(preview: InvitationPreview) {
  if (preview.accepting) return null;
  if (preview.status === "revoked") {
    return "The room owner revoked this invitation. Ask them for a new link.";
  }
  if (preview.status === "expired") {
    return "This invitation has expired. Ask the room owner for a new link.";
  }
  if (preview.status === "exhausted") {
    return "This invitation has already been used its maximum number of times.";
  }
  if (preview.member_count >= preview.max_members) {
    return "This room is full. Ask the owner to free a space or create a new room.";
  }

  return "This invitation can no longer be used. Ask the room owner for a new link.";
}

function InvalidInvite() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Link2Off className="size-5 text-muted-foreground" aria-hidden />
          Invitation not found
        </CardTitle>
        <CardDescription>
          This link is invalid or no longer exists. Ask your flatmate to send a
          fresh invitation.
        </CardDescription>
      </CardHeader>
      <CardFooter className="flex flex-col gap-2 sm:flex-row">
        <Button asChild variant="outline" className="w-full sm:flex-1">
          <Link href="/">Go home</Link>
        </Button>
        <Button asChild className="w-full sm:flex-1">
          <Link href="/login">Sign in</Link>
        </Button>
      </CardFooter>
    </Card>
  );
}

function InviteSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-2 h-7 w-48" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-28 w-full rounded-lg" />
        <Skeleton className="h-10 w-full" />
      </CardContent>
    </Card>
  );
}
