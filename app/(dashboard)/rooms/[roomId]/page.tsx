import {
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  Plus,
  ReceiptText,
  Scale,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { RoomRealtime } from "@/components/dashboard/room-realtime";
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
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getRoomDashboard,
  type CategoryBreakdownItem,
  type ExpenseTrendPoint,
  type MemberSummaryItem,
  type RoomDashboard,
} from "@/lib/dashboard/dal";
import {
  getRecentExpenses,
  type ExpenseWithMeta,
} from "@/lib/expenses/dal";
import {
  formatDate,
  formatDateRange,
  formatShortDate,
} from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import {
  getActiveCycle,
  getRoomAccess,
  getRoomMembers,
  isUuid,
} from "@/lib/rooms/dal";
import { cn, getInitials } from "@/lib/utils";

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

  const [{ room, user, membership }, members, cycle, recentExpenses] =
    await Promise.all([
      getRoomAccess(roomId),
      getRoomMembers(roomId),
      getActiveCycle(roomId),
      getRecentExpenses(roomId, 5),
    ]);

  const activeMembers = members.filter((member) => member.status === "active");
  const isOwner = membership.role === "owner";
  const isFull = activeMembers.length >= room.max_members;

  const header = (
    <PageHeader
      title="Overview"
      description={
        cycle
          ? `${room.name} · Active cycle: ${cycle.name} · ${formatDateRange(
              cycle.start_date,
              cycle.end_date,
            )}`
          : room.name
      }
      actions={
        <>
          <RoomRealtime roomId={room.id} />
          {cycle ? (
            <Button asChild>
              <Link href={`/rooms/${room.id}/expenses/new`}>
                <Plus aria-hidden />
                Add expense
              </Link>
            </Button>
          ) : (
            <Button asChild>
              <Link href={`/rooms/${room.id}/cycles`}>
                <CalendarRange aria-hidden />
                Manage cycles
              </Link>
            </Button>
          )}
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link href={`/rooms/${room.id}/members`}>
              <Users aria-hidden />
              Members
            </Link>
          </Button>
        </>
      }
    />
  );

  if (!cycle) {
    return (
      <>
        {header}
        <EmptyState
          icon={CalendarRange}
          title="No active cycle"
          description="Start a new expense cycle to track shared expenses, balances and settlements for this period."
          action={
            <Button asChild>
              <Link href={`/rooms/${room.id}/cycles`}>
                <CalendarRange aria-hidden />
                Go to cycles
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  const dashboard = await getRoomDashboard(
    room.id,
    cycle.id,
    members,
    user.id,
  );

  return (
    <>
      {header}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Wallet className="size-4" aria-hidden />}
          label="Total expenses"
          value={formatAmount(paiseToAmount(dashboard.totalExpensePaise))}
          hint={
            dashboard.expenseCount === 0
              ? "No expenses in this cycle yet"
              : `${dashboard.expenseCount} expense${
                  dashboard.expenseCount === 1 ? "" : "s"
                } in ${cycle.name}`
          }
        />
        <SummaryCard
          icon={<ArrowUpRight className="size-4" aria-hidden />}
          label="You paid"
          value={formatAmount(paiseToAmount(dashboard.myPaidPaise))}
          hint="What you paid for the room"
        />
        <SummaryCard
          icon={<Scale className="size-4" aria-hidden />}
          label="Your share"
          value={formatAmount(paiseToAmount(dashboard.mySharePaise))}
          hint="Your allocated portion of expenses"
        />
        <SummaryCard
          icon={balanceIcon(dashboard.myRemainingPaise)}
          label="Your balance"
          value={formatBalance(dashboard.myRemainingPaise)}
          hint={balanceHint(dashboard)}
          tone={
            dashboard.myRemainingPaise > 0
              ? "positive"
              : dashboard.myRemainingPaise < 0
                ? "negative"
                : "default"
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
            <div className="space-y-1.5">
              <CardTitle>Recent expenses</CardTitle>
              <CardDescription>
                {dashboard.expenseCount === 0
                  ? `Nothing recorded in ${cycle.name} yet.`
                  : `${dashboard.expenseCount} expense${
                      dashboard.expenseCount === 1 ? "" : "s"
                    } · ${formatAmount(
                      paiseToAmount(dashboard.totalExpensePaise),
                    )} in ${cycle.name}`}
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
                  isOwner
                    ? "Record the first shared expense for this cycle. It will appear here, in the expense list and in balances."
                    : "The first shared expense will appear here, in the expense list and in balances."
                }
                action={
                  <Button asChild size="sm">
                    <Link href={`/rooms/${room.id}/expenses/new`}>
                      <Plus aria-hidden />
                      Add your first expense
                    </Link>
                  </Button>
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

        <div className="space-y-4">
          <SettlementSummaryCard
            dashboard={dashboard}
            roomId={room.id}
            members={members}
            cycleName={cycle.name}
          />
          <CategoryBreakdownCard
            items={dashboard.categoryBreakdown}
            totalPaise={dashboard.totalExpensePaise}
          />
        </div>
      </div>

      <ExpenseTrendCard points={dashboard.trend} />

      <MemberSummaryCard
        members={dashboard.members}
        roomId={room.id}
        cycleName={cycle.name}
      />

      {isOwner && !isFull ? (
        <Card>
          <CardContent className="flex flex-col gap-3 pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-sm font-medium">Invite your flatmates</p>
              <p className="text-sm text-muted-foreground">
                Share a secure link from the Members page. It expires after seven
                days.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/members#invite`}>
                <Users aria-hidden />
                Invite members
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  tone?: "default" | "positive" | "negative";
}) {
  return (
    <Card>
      <CardContent className="space-y-2 pt-6">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {icon}
          {label}
        </div>
        <p
          className={cn(
            "text-lg font-semibold tabular-nums",
            tone === "positive" && "text-success",
            tone === "negative" && "text-destructive",
          )}
        >
          {value}
        </p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function SettlementSummaryCard({
  dashboard,
  roomId,
  members,
  cycleName,
}: {
  dashboard: RoomDashboard;
  roomId: string;
  members: { user_id: string; profile: { full_name: string } | null }[];
  cycleName: string;
}) {
  const nameById = new Map(
    members.map((member) => [
      member.user_id,
      member.profile?.full_name ?? "FlatMate member",
    ]),
  );
  const hasSuggestionsForMe =
    dashboard.owes.length > 0 || dashboard.owedToYou.length > 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Wallet className="size-4 text-muted-foreground" aria-hidden />
          Settlement summary
        </CardTitle>
        <CardDescription>
          Suggested transfers for {cycleName}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasSuggestionsForMe ? (
          <div className="space-y-4">
            {dashboard.owes.length > 0 ? (
              <SettlementGroup
                title="You owe"
                direction="outgoing"
                suggestions={dashboard.owes}
                nameById={nameById}
              />
            ) : null}

            {dashboard.owes.length > 0 && dashboard.owedToYou.length > 0 ? (
              <Separator />
            ) : null}

            {dashboard.owedToYou.length > 0 ? (
              <SettlementGroup
                title="Owed to you"
                direction="incoming"
                suggestions={dashboard.owedToYou}
                nameById={nameById}
              />
            ) : null}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-sm text-muted-foreground">
            {dashboard.totalExpensePaise === 0
              ? "Settlement suggestions appear after the first expense."
              : "You are all settled for this cycle."}
          </p>
        )}

        <Button asChild variant="outline" size="sm" className="w-full">
          <Link href={`/rooms/${roomId}/settlements`}>
            Review settlements
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}

function SettlementGroup({
  title,
  direction,
  suggestions,
  nameById,
}: {
  title: string;
  direction: "outgoing" | "incoming";
  suggestions: RoomDashboard["owes"];
  nameById: Map<string, string>;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </p>
      <ul className="space-y-2">
        {suggestions.map((suggestion) => {
          const otherUserId =
            direction === "outgoing"
              ? suggestion.toUserId
              : suggestion.fromUserId;
          const name = nameById.get(otherUserId) ?? "FlatMate member";

          return (
            <li
              key={`${suggestion.fromUserId}-${suggestion.toUserId}`}
              className="flex items-center justify-between gap-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-success">
                  {getInitials(name)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{name}</p>
                  <p className="text-xs text-muted-foreground">
                    {direction === "outgoing" ? "You pay" : "Pays you"}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-medium tabular-nums">
                {formatAmount(paiseToAmount(suggestion.amountPaise))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function CategoryBreakdownCard({
  items,
  totalPaise,
}: {
  items: CategoryBreakdownItem[];
  totalPaise: number;
}) {
  const maxPaise = items.reduce(
    (max, item) => Math.max(max, item.totalPaise),
    0,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Scale className="size-4 text-muted-foreground" aria-hidden />
          Category breakdown
        </CardTitle>
        <CardDescription>Where this cycle&apos;s money went.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 || totalPaise === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-muted/30 p-3 text-sm text-muted-foreground">
            Category totals appear after the first expense.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const percent = Math.round((item.totalPaise / totalPaise) * 100);
              const width =
                maxPaise > 0
                  ? Math.max(2, Math.round((item.totalPaise / maxPaise) * 100))
                  : 0;

              return (
                <li key={item.categoryId ?? item.name}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {formatAmount(paiseToAmount(item.totalPaise))}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                      aria-hidden
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${width}%` }}
                      />
                    </div>
                    <span className="w-9 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
                      {percent}%
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ExpenseTrendCard({ points }: { points: ExpenseTrendPoint[] }) {
  // One spending day is a data point, not a trend.
  if (points.length < 2) return null;

  const maxPaise = points.reduce(
    (max, point) => Math.max(max, point.totalPaise),
    0,
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <TrendingUp className="size-4 text-muted-foreground" aria-hidden />
          Spending trend
        </CardTitle>
        <CardDescription>Daily totals for days with expenses.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex items-end gap-2 overflow-x-auto pb-1">
          {points.map((point) => {
            const height =
              maxPaise > 0
                ? Math.max(6, Math.round((point.totalPaise / maxPaise) * 150))
                : 6;
            const amount = formatAmount(paiseToAmount(point.totalPaise));

            return (
              <li
                key={point.date}
                className="flex min-w-8 flex-1 flex-col items-center justify-end gap-1.5"
              >
                <div
                  className="w-full max-w-12 rounded-t-md bg-primary/80"
                  style={{ height }}
                  title={`${formatDate(point.date)}: ${amount}`}
                  aria-hidden
                />
                <span className="whitespace-nowrap text-[10px] text-muted-foreground">
                  {formatShortDate(point.date)}
                </span>
                <span className="sr-only">
                  {formatDate(point.date)}: {amount}
                </span>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function MemberSummaryCard({
  members,
  roomId,
  cycleName,
}: {
  members: MemberSummaryItem[];
  roomId: string;
  cycleName: string;
}) {
  const maxPaise = members.reduce(
    (max, member) => Math.max(max, member.paidPaise, member.sharePaise),
    0,
  );

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" aria-hidden />
            Member summary
          </CardTitle>
          <CardDescription>
            What each flatmate paid and was allocated in {cycleName}.
          </CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm">
          <Link href={`/rooms/${roomId}/members`}>
            Members
            <ArrowRight aria-hidden />
          </Link>
        </Button>
      </CardHeader>
      <CardContent>
        <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" aria-hidden />
            Paid
          </span>
          <span className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-full bg-muted-foreground/40"
              aria-hidden
            />
            Share
          </span>
        </div>

        <ul className="divide-y divide-border">
          {members.map((member) => (
            <li
              key={member.userId}
              className="grid gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] sm:items-center"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
                  {getInitials(member.name)}
                </span>
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium">
                    <span className="truncate">{member.name}</span>
                    {member.isCurrentUser ? (
                      <Badge variant="secondary">You</Badge>
                    ) : null}
                    {member.status === "inactive" ? (
                      <Badge variant="outline">Left</Badge>
                    ) : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {member.role === "owner" ? "Owner" : "Member"}
                    {member.openingPaise !== 0
                      ? ` · Opening ${signedAmount(member.openingPaise)}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <MemberBar
                  label="Paid"
                  amountPaise={member.paidPaise}
                  maxPaise={maxPaise}
                  tone="primary"
                />
                <MemberBar
                  label="Share"
                  amountPaise={member.sharePaise}
                  maxPaise={maxPaise}
                  tone="muted"
                />
              </div>

              <div className="text-left sm:text-right">
                <p
                  className={cn(
                    "text-sm font-medium",
                    member.remainingPaise > 0 && "text-success",
                    member.remainingPaise < 0 && "text-destructive",
                  )}
                >
                  {member.remainingPaise > 0
                    ? "Gets back"
                    : member.remainingPaise < 0
                      ? "Owes"
                      : "Settled"}
                </p>
                {member.remainingPaise !== 0 ? (
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {formatAmount(
                      paiseToAmount(Math.abs(member.remainingPaise)),
                    )}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function MemberBar({
  label,
  amountPaise,
  maxPaise,
  tone,
}: {
  label: string;
  amountPaise: number;
  maxPaise: number;
  tone: "primary" | "muted";
}) {
  const width =
    maxPaise > 0
      ? Math.max(
          amountPaise > 0 ? 2 : 0,
          Math.round((amountPaise / maxPaise) * 100),
        )
      : 0;

  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-[11px] text-muted-foreground">
        {label}
      </span>
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
        aria-hidden
      >
        <div
          className={cn(
            "h-full rounded-full",
            tone === "primary" ? "bg-primary" : "bg-muted-foreground/40",
          )}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="w-24 shrink-0 text-right text-xs tabular-nums">
        {formatAmount(paiseToAmount(amountPaise))}
      </span>
    </div>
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

function formatBalance(paise: number) {
  if (paise > 0) {
    return `You get back ${formatAmount(paiseToAmount(paise))}`;
  }

  if (paise < 0) {
    return `You owe ${formatAmount(paiseToAmount(-paise))}`;
  }

  return "You're settled";
}

function balanceHint(dashboard: RoomDashboard) {
  const parts: string[] = [];

  if (dashboard.hasOpeningBalances) parts.push("Opening balance included");
  if (dashboard.hasConfirmedSettlements) {
    parts.push("Confirmed settlements applied");
  }

  return parts.length > 0 ? parts.join(" · ") : "Paid minus your share";
}

function balanceIcon(paise: number) {
  if (paise > 0) return <TrendingUp className="size-4" aria-hidden />;
  if (paise < 0) return <TrendingDown className="size-4" aria-hidden />;

  return <CheckCircle2 className="size-4" aria-hidden />;
}

function signedAmount(paise: number) {
  const amount = formatAmount(paiseToAmount(Math.abs(paise)));

  if (paise > 0) return `+${amount}`;
  if (paise < 0) return `-${amount}`;

  return amount;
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
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}
