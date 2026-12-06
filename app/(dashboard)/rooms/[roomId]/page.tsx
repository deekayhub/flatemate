import {
  ArrowRight,
  CalendarRange,
  Home,
  Plus,
  ReceiptText,
  ShieldCheck,
  UserPlus,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { EmptyState } from "@/components/shared/empty-state";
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
  getCycleExpenseSummary,
  getRecentExpenses,
  type ExpenseWithMeta,
} from "@/lib/expenses/dal";
import { formatDate, formatDateRange } from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import {
  getActiveCycle,
  getRoomAccess,
  getRoomMembers,
  isUuid,
} from "@/lib/rooms/dal";
import { getInitials } from "@/lib/utils";

export default function RoomOverviewPage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  return (
    <Suspense fallback={<RoomOverviewSkeleton />}>
      <RoomOverview params={params} />
    </Suspense>
  );
}

async function RoomOverview({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  if (!isUuid(roomId)) notFound();

  const [{ room, membership }, members, cycle, recentExpenses] =
    await Promise.all([
      getRoomAccess(roomId),
      getRoomMembers(roomId),
      getActiveCycle(roomId),
      getRecentExpenses(roomId, 5),
    ]);

  const cycleSummary = cycle
    ? await getCycleExpenseSummary(room.id, cycle.id)
    : { count: 0, totalPaise: 0 };

  const activeMembers = members.filter((member) => member.status === "active");
  const isOwner = membership.role === "owner";
  const isFull = activeMembers.length >= room.max_members;

  return (
    <>
      <PageHeader
        title={room.name}
        description={
          room.description ??
          "Your shared flat. Invite flatmates, then start tracking expenses."
        }
        actions={
          <>
            {cycle ? (
              <Button asChild>
                <Link href={`/rooms/${room.id}/expenses/new`}>
                  <Plus aria-hidden />
                  Add expense
                </Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/cycles`}>
                <CalendarRange aria-hidden />
                Cycles
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/members`}>
                <Users aria-hidden />
                Members
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Users className="size-4" aria-hidden />}
          label="Members"
          value={`${activeMembers.length} of ${room.max_members}`}
          hint={isFull ? "Room is full" : `${room.max_members - activeMembers.length} spaces available`}
        />
        <SummaryCard
          icon={<CalendarRange className="size-4" aria-hidden />}
          label="Current cycle"
          value={cycle?.name ?? "No active cycle"}
          hint={
            cycle
              ? `${formatDateRange(cycle.start_date, cycle.end_date)} · ${formatAmount(
                  paiseToAmount(cycleSummary.totalPaise),
                )}`
              : "Create a cycle to start tracking expenses"
          }
        />
        <SummaryCard
          icon={<ShieldCheck className="size-4" aria-hidden />}
          label="Your role"
          value={isOwner ? "Owner" : "Member"}
          hint={
            isOwner
              ? "You can invite and remove members"
              : "The owner manages invitations"
          }
        />
        <SummaryCard
          icon={<Home className="size-4" aria-hidden />}
          label="Room status"
          value={room.status === "active" ? "Active" : "Archived"}
          hint={`Created ${new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
            timeZone: "UTC",
          }).format(new Date(room.created_at))}`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1.5">
              <CardTitle>Recent expenses</CardTitle>
              <CardDescription>
                {cycle
                  ? `${cycleSummary.count} expense${
                      cycleSummary.count === 1 ? "" : "s"
                    } · ${formatAmount(
                      paiseToAmount(cycleSummary.totalPaise),
                    )} in ${cycle.name}`
                  : "Expenses from every cycle show up here."}
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/rooms/${room.id}/expenses`}>
                View all
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {recentExpenses.length === 0 ? (
              <EmptyState
                icon={ReceiptText}
                title="No expenses yet"
                description={
                  cycle
                    ? "Record the first shared expense for this cycle. It will appear here, in the expense list and in balances."
                    : "Start the next expense cycle to record shared expenses again."
                }
                action={
                  cycle ? (
                    <Button asChild size="sm">
                      <Link href={`/rooms/${room.id}/expenses/new`}>
                        <Plus aria-hidden />
                        Add your first expense
                      </Link>
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="divide-y divide-border">
                {recentExpenses.map((expense) => (
                  <RecentExpenseRow
                    key={expense.id}
                    expense={expense}
                    roomId={room.id}
                  />
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1.5">
              <CardTitle>Members</CardTitle>
              <CardDescription>
                {activeMembers.length} active
                {members.length > activeMembers.length
                  ? `, ${members.length - activeMembers.length} inactive`
                  : ""}
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href={`/rooms/${room.id}/members`}>
                View all
                <ArrowRight aria-hidden />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-3">
            {members.slice(0, 4).map((member) => (
              <div key={member.id} className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
                  {getInitials(member.profile?.full_name ?? "FlatMate member")}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {member.profile?.full_name ?? "FlatMate member"}
                    {member.user_id === membership.user_id ? (
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                        (you)
                      </span>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {member.role === "owner" ? "Owner" : "Member"}
                    {member.status === "inactive" ? " · Inactive" : ""}
                  </p>
                </div>
                <Badge
                  variant={member.status === "active" ? "success" : "outline"}
                >
                  {member.status === "active" ? "Active" : "Inactive"}
                </Badge>
              </div>
            ))}

            {isOwner && !isFull ? (
              <div className="rounded-lg border border-dashed border-border p-3">
                <p className="text-sm font-medium">Invite your flatmates</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Share a secure link from the Members page. It expires after
                  seven days.
                </p>
                <Button asChild size="sm" className="mt-3">
                  <Link href={`/rooms/${room.id}/members#invite`}>
                    <UserPlus aria-hidden />
                    Invite members
                  </Link>
                </Button>
              </div>
            ) : null}

            {isOwner && isFull ? (
              <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
                This room has reached its member limit. Remove a member or
                create a new room to add more people.
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <Card>
      <CardContent className="space-y-2 pt-6">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {icon}
          {label}
        </div>
        <p className="truncate text-lg font-semibold" title={value}>
          {value}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function RecentExpenseRow({
  expense,
  roomId,
}: {
  expense: ExpenseWithMeta;
  roomId: string;
}) {
  return (
    <li>
      <Link
        href={`/rooms/${roomId}/expenses/${expense.id}`}
        className="flex items-center gap-3 py-3 transition-colors first:pt-0 last:pb-0 hover:bg-muted/30"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <ReceiptText className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{expense.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {expense.category?.name ?? "Uncategorised"} · Paid by{" "}
            {expense.payer?.full_name ?? "FlatMate member"}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-medium tabular-nums">
            {formatAmount(expense.amount)}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDate(expense.expense_date)}
          </p>
        </div>
      </Link>
    </li>
  );
}

function RoomOverviewSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-72" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  );
}
