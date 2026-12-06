import {
  ArrowLeft,
  CalendarDays,
  Crown,
  Home,
  Link2,
  ShieldCheck,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CreateInvitationForm } from "@/components/rooms/create-invitation-form";
import { RemoveMemberButton } from "@/components/rooms/remove-member-button";
import { RevokeInvitationButton } from "@/components/rooms/revoke-invitation-button";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatDateTime,
  formatTimestampDate,
} from "@/lib/format";
import {
  getActiveInvitations,
  getRoomAccess,
  getRoomMembers,
  isUuid,
  type RoomMemberWithProfile,
} from "@/lib/rooms/dal";
import { getInitials } from "@/lib/utils";

export default function MembersPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  return (
    <Suspense fallback={<MembersSkeleton />}>
      <MembersContent params={params} />
    </Suspense>
  );
}

async function MembersContent({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  if (!isUuid(roomId)) notFound();

  const [{ room, membership }, members] = await Promise.all([
    getRoomAccess(roomId),
    getRoomMembers(roomId),
  ]);

  const isOwner = membership.role === "owner";
  const invitations = isOwner ? await getActiveInvitations(roomId) : [];

  const activeMembers = members.filter((member) => member.status === "active");
  const inactiveMembers = members.filter(
    (member) => member.status === "inactive",
  );
  const ownerMember = members.find((member) => member.role === "owner");
  const isFull = activeMembers.length >= room.max_members;

  return (
    <>
      <PageHeader
        title="Members"
        description={room.name}
        actions={
          <Button asChild variant="outline">
            <Link href={`/rooms/${room.id}`}>
              <ArrowLeft aria-hidden />
              Overview
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-4 text-muted-foreground" aria-hidden />
                Active members
              </CardTitle>
              <CardDescription>
                {activeMembers.length} of {room.max_members} spaces used. Only
                active members can read this room.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {activeMembers.map((member) => (
                <MemberRow
                  key={member.id}
                  member={member}
                  isSelf={member.user_id === membership.user_id}
                  canRemove={isOwner && member.role === "member"}
                  roomId={room.id}
                />
              ))}
            </CardContent>
          </Card>

          {inactiveMembers.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Inactive members</CardTitle>
                <CardDescription>
                  Former members stay visible so expense and settlement history
                  remains accountable.
                </CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {inactiveMembers.map((member) => (
                  <MemberRow
                    key={member.id}
                    member={member}
                    isSelf={member.user_id === membership.user_id}
                    canRemove={false}
                    roomId={room.id}
                  />
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-4">
          <Card id="invite" className="scroll-mt-24">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="size-4 text-muted-foreground" aria-hidden />
                Invite flatmates
              </CardTitle>
              <CardDescription>
                Links are valid for seven days. Anyone with a link can join
                until the room is full or the link is revoked.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <CreateInvitationForm
                roomId={room.id}
                canInvite={isOwner}
                isFull={isFull}
              />

              {isOwner && invitations.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    Active links
                  </p>

                  {invitations.map((invitation) => (
                    <div
                      key={invitation.id}
                      className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-medium">Invite link</p>
                        <p className="text-xs text-muted-foreground">
                          Expires {formatDateTime(invitation.expires_at)}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Used {invitation.use_count}
                          {invitation.max_uses
                            ? ` of ${invitation.max_uses}`
                            : ""}{" "}
                          times
                        </p>
                      </div>
                      <RevokeInvitationButton
                        invitationId={invitation.id}
                        roomId={room.id}
                      />
                    </div>
                  ))}

                  <p className="text-xs text-muted-foreground">
                    For security only a token hash is stored. Copy a link at
                    the moment you create it; otherwise generate a new one.
                  </p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Home className="size-4 text-muted-foreground" aria-hidden />
                Room details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Detail label="Name" value={room.name} />
              <Detail
                label="Description"
                value={room.description ?? "No description"}
              />
              <Detail
                label="Capacity"
                value={`${activeMembers.length} of ${room.max_members} active`}
              />
              <Detail
                label="Owner"
                value={ownerMember?.profile?.full_name ?? "Room owner"}
              />
              <Detail
                label="Created"
                value={formatTimestampDate(room.created_at)}
              />
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={room.status === "active" ? "success" : "outline"}>
                  {room.status === "active" ? "Active" : "Archived"}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function MemberRow({
  member,
  isSelf,
  canRemove,
  roomId,
}: {
  member: RoomMemberWithProfile;
  isSelf: boolean;
  canRemove: boolean;
  roomId: string;
}) {
  const name = member.profile?.full_name ?? "FlatMate member";

  return (
    <div className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
        {getInitials(name)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
          <span className="truncate">{name}</span>
          {isSelf ? (
            <span className="text-xs font-normal text-muted-foreground">
              (you)
            </span>
          ) : null}
          {member.role === "owner" ? (
            <Badge variant="outline">
              <Crown aria-hidden />
              Owner
            </Badge>
          ) : null}
          {member.status === "inactive" ? (
            <Badge variant="outline">Inactive</Badge>
          ) : null}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3" aria-hidden />
            Joined {formatTimestampDate(member.joined_at)}
          </span>
          {member.status === "inactive" && member.left_at ? (
            <span>Left {formatTimestampDate(member.left_at)}</span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="size-3" aria-hidden />
            {member.role === "owner" ? "Full control" : "Member access"}
          </span>
        </p>
      </div>

      {canRemove && member.status === "active" ? (
        <RemoveMemberButton roomId={roomId} memberId={member.user_id} />
      ) : null}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right break-words">{value}</span>
    </div>
  );
}

function MembersSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
