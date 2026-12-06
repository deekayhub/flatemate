import {
  ArrowLeft,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  CircleDot,
  History,
  Lock,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { CloseCycleButton } from "@/components/cycles/close-cycle-button";
import { CreateCycleForm } from "@/components/cycles/create-cycle-form";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { getExpenseCycles } from "@/lib/cycles/dal";
import { getCycleExpenseSummary } from "@/lib/expenses/dal";
import {
  addDaysIsoDate,
  formatDate,
  formatDateRange,
  formatMonthYear,
  formatTimestampDate,
  todayIsoDate,
} from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import { getRoomAccess, isUuid } from "@/lib/rooms/dal";

export default function CyclesPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ created?: string; closed?: string }>;
}) {
  return (
    <Suspense fallback={<CyclesSkeleton />}>
      <CyclesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CyclesContent({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: Promise<{ created?: string; closed?: string }>;
}) {
  const [{ roomId }, notices] = await Promise.all([params, searchParams]);

  if (!isUuid(roomId)) notFound();

  const [{ room, membership }, cycles] = await Promise.all([
    getRoomAccess(roomId),
    getExpenseCycles(roomId),
  ]);

  const activeCycle = cycles.find((cycle) => cycle.status === "active") ?? null;
  const closedCycles = cycles.filter((cycle) => cycle.status === "closed");
  const isOwner = membership.role === "owner";

  const cycleSummary = activeCycle
    ? await getCycleExpenseSummary(room.id, activeCycle.id)
    : { count: 0, totalPaise: 0 };

  const latestEndDate = cycles.reduce(
    (latest, cycle) => (cycle.end_date > latest ? cycle.end_date : latest),
    "",
  );
  const today = todayIsoDate();
  const candidateStart = latestEndDate
    ? addDaysIsoDate(latestEndDate, 1)
    : today;
  const defaultStartDate = candidateStart < today ? today : candidateStart;
  const defaultEndDate = addDaysIsoDate(defaultStartDate, 30);

  return (
    <>
      <PageHeader
        title="Expense cycles"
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

      {notices.created ? (
        <Alert variant="success">
          <AlertTitle>Cycle created</AlertTitle>
          <AlertDescription>
            The new cycle is active. Add its first expense from the expenses
            page.
          </AlertDescription>
        </Alert>
      ) : null}

      {notices.closed ? (
        <Alert variant="success">
          <AlertTitle>Cycle closed</AlertTitle>
          <AlertDescription>
            The cycle is now read-only and stays in the history below. The owner
            can create the next cycle.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {activeCycle ? (
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
                <div className="min-w-0 space-y-1.5">
                  <CardTitle className="flex items-center gap-2">
                    <CalendarRange
                      className="size-4 text-muted-foreground"
                      aria-hidden
                    />
                    {activeCycle.name}
                  </CardTitle>
                  <CardDescription>
                    {formatDateRange(
                      activeCycle.start_date,
                      activeCycle.end_date,
                    )}
                  </CardDescription>
                </div>
                <Badge variant="success">
                  <CircleDot aria-hidden />
                  Active
                </Badge>
              </CardHeader>

              <CardContent className="grid gap-3 sm:grid-cols-3">
                <Detail
                  label="Starts"
                  value={formatDate(activeCycle.start_date)}
                />
                <Detail label="Ends" value={formatDate(activeCycle.end_date)} />
                <Detail
                  label="Expenses"
                  value={`${cycleSummary.count} recorded`}
                />
                <Detail
                  label="Total spend"
                  value={formatAmount(paiseToAmount(cycleSummary.totalPaise))}
                />
                <Detail
                  label="Created"
                  value={formatTimestampDate(activeCycle.created_at)}
                />
              </CardContent>

              <CardContent>
                <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-5 text-muted-foreground">
                  Expenses dated inside this range belong to this cycle. When the
                  owner closes it, the cycle becomes read-only and can no longer
                  receive expenses.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CalendarClock
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                  No active cycle
                </CardTitle>
                <CardDescription>
                  Expense entry is paused until a cycle is active.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Alert variant="warning">
                  <AlertTitle>Start the next cycle</AlertTitle>
                  <AlertDescription>
                    {isOwner
                      ? "Create a cycle with a fresh date range. It cannot overlap a previous cycle."
                      : "Ask the room owner to create the next expense cycle."}
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-muted-foreground" aria-hidden />
                Cycle history
              </CardTitle>
              <CardDescription>
                Closed cycles stay available as a read-only record of past
                expenses.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {closedCycles.length === 0 ? (
                <EmptyState
                  icon={History}
                  title="No previous cycles"
                  description="Once a cycle is closed it will appear here with its dates and status."
                  className="py-10"
                />
              ) : (
                <ul className="divide-y divide-border">
                  {closedCycles.map((cycle) => (
                    <li
                      key={cycle.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {cycle.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateRange(cycle.start_date, cycle.end_date)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        {cycle.closed_at ? (
                          <span>
                            Closed {formatTimestampDate(cycle.closed_at)}
                          </span>
                        ) : null}
                        <Badge variant="outline">
                          <Lock aria-hidden />
                          Closed
                        </Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {isOwner && !activeCycle ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                  Create next cycle
                </CardTitle>
                <CardDescription>
                  Choose a name and a non-overlapping date range. The new cycle
                  starts empty.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CreateCycleForm
                  roomId={room.id}
                  defaultStartDate={defaultStartDate}
                  defaultEndDate={defaultEndDate}
                  suggestedName={formatMonthYear(defaultStartDate)}
                />
              </CardContent>
            </Card>
          ) : null}

          {isOwner && activeCycle ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="size-4 text-muted-foreground" aria-hidden />
                  Close this cycle
                </CardTitle>
                <CardDescription>
                  Closing makes the cycle read-only and unlocks the next cycle.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Outstanding settlement history is preserved. Submitted
                  settlement payments must be resolved before a cycle can close.
                </p>
                <CloseCycleButton
                  roomId={room.id}
                  cycleId={activeCycle.id}
                  cycleName={activeCycle.name}
                />
              </CardContent>
            </Card>
          ) : null}

          {!isOwner ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                  Cycle management
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Only the room owner can create or close expense cycles.
                  Everything here stays visible to active members.
                </p>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>How cycles work</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <Rule>
                A room has exactly one active cycle at a time.
              </Rule>
              <Rule>
                Cycle dates must not overlap an earlier cycle.
              </Rule>
              <Rule>
                Each expense must fall inside the active cycle&apos;s inclusive
                date range.
              </Rule>
              <Rule>
                Closed cycles are read-only in the MVP and remain in history.
              </Rule>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium">{value}</p>
    </div>
  );
}

function Rule({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-2.5">
      <CheckCircle2
        className="mt-0.5 size-4 shrink-0 text-success"
        aria-hidden
      />
      <p>{children}</p>
    </div>
  );
}

function CyclesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-80 rounded-xl" />
          <Skeleton className="h-56 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
