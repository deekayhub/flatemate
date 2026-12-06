import { ArrowLeft, CheckCircle2, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";

import { CreateRoomForm } from "@/components/rooms/create-room-form";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NewRoomPage() {
  return (
    <>
      <PageHeader
        title="Create a room"
        description="Set up your flat, choose the first cycle dates and invite your flatmates."
        actions={
          <Button asChild variant="outline">
            <Link href="/dashboard">
              <ArrowLeft aria-hidden />
              Back
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Room details</CardTitle>
            <CardDescription>
              Everything here can be used right away. Expense tracking is ready
              as soon as the room is created; balances arrive in a later phase.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CreateRoomForm />
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>What happens next</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            <div className="flex gap-3">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <p>
                You become the owner and an active member. Your first expense
                cycle starts on the dates you choose.
              </p>
            </div>
            <div className="flex gap-3">
              <Users className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p>
                Invite up to the member limit from the Members page. The room
                closes to new joins as soon as it is full.
              </p>
            </div>
            <div className="flex gap-3">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <p>
                Only active members can read room data. Invitation links expire
                after seven days and can be revoked at any time.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
