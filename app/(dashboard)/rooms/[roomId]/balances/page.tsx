import {
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  Scale,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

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
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getCycleBalances,
  type CycleBalanceSnapshot,
} from "@/lib/balances/dal";
import type { MemberBalance } from "@/lib/balances/engine";
import { getExpenseCycles } from "@/lib/cycles/dal";
import { formatDateRange } from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import {
  getRoomAccess,
  getRoomMembers,
  isUuid,
  type RoomMemberWithProfile,
} from "@/lib/rooms/dal";
import { cn, getInitials } from "@/lib/utils";
import type { ExpenseCycle } from "@/types/database";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function single(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default function BalancesPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<BalancesSkeleton />}>
      <BalancesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function BalancesContent({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: SearchParams;
}) {
  const [{ roomId }, query] = await Promise.all([params, searchParams]);

  if (!isUuid(roomId)) notFound();

  const [{ room, user }, cycles, members] = await Promise.all([
    getRoomAccess(roomId),
    getExpenseCycles(roomId),
    getRoomMembers(roomId),
  ]);

  if (cycles.length === 0) {
    return (
      <>
        <PageHeader
          title="Balances"
          description={room.name}
          actions={
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}`}>
                <ArrowLeftRight aria-hidden />
                Overview
              </Link>
            </Button>
          }
        />
        <EmptyState
          icon={Scale}
          title="No expense cycles yet"
          description="Balances appear after the first expense cycle starts and members record shared expenses."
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

  const selectedCycle = resolveCycle(cycles, single(query.cycle));
  const session = await getCycleBalances(
    room.id,
    selectedCycle.id,
    members.map((member) => ({ userId: member.user_id })),
  );
  const { balances } = session;

  const memberById = new Map(
    members.map((member) => [member.user_id, member]),
  );
  const rows = balances.members.map((balance) => ({
    balance,
    member: memberById.get(balance.userId) ?? null,
  }));

  const myBalance =
    balances.members.find((balance) => balance.userId === user.id) ?? null;
  const myRemainingPaise = myBalance?.remainingPaise ?? 0;
  const suggestions = balances.suggestions;
  const owes = suggestions.filter(
    (suggestion) => suggestion.fromUserId === user.id,
  );
  const owedToYou = suggestions.filter(
    (suggestion) => suggestion.toUserId === user.id,
  );

  return (
    <>
      <PageHeader
        title="Balances"
        description={room.name}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/expenses`}>
                <Wallet aria-hidden />
                Expenses
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/cycles`}>
                <CalendarRange aria-hidden />
                Cycles
              </Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Scale className="size-4 text-muted-foreground" aria-hidden />
              {selectedCycle.name}
            </CardTitle>
            <CardDescription>
              {formatDateRange(
                selectedCycle.start_date,
                selectedCycle.end_date,
              )}{" "}
              · {selectedCycle.status === "active" ? "Active" : "Closed"}
            </CardDescription>
          </div>

          <form
            method="get"
            action={`/rooms/${room.id}/balances`}
            className="flex items-end gap-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="balanceCycle">Cycle</Label>
              <NativeSelect
                id="balanceCycle"
                name="cycle"
                defaultValue={selectedCycle.id}
                className="w-56"
              >
                {cycles.map((cycle) => (
                  <option key={cycle.id} value={cycle.id}>
                    {cycle.name}
                    {cycle.status === "active" ? " (current)" : " (closed)"}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button type="submit" variant="outline">
              Show
            </Button>
          </form>
        </CardHeader>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat
          icon={<Wallet className="size-4" aria-hidden />}
          label="Total expenses"
          value={formatAmount(paiseToAmount(balances.totalExpensePaise))}
          hint={`${suggestions.length} suggested transfer${
            suggestions.length === 1 ? "" : "s"
          }`}
        />
        <Stat
          icon={
            myRemainingPaise >= 0 ? (
              <TrendingUp className="size-4" aria-hidden />
            ) : (
              <TrendingDown className="size-4" aria-hidden />
            )
          }
          label="Your balance"
          value={signedAmount(myRemainingPaise)}
          hint={balanceLabel(myRemainingPaise)}
          tone={
            myRemainingPaise > 0
              ? "positive"
              : myRemainingPaise < 0
                ? "negative"
                : "muted"
          }
        />
      </div>

      {!balances.isZeroSum ? (
        <Alert variant="warning">
          <AlertTitle>Balances need review</AlertTitle>
          <AlertDescription>
            Member balances do not currently add up to zero. Check for incomplete
            expense splits or unexpected records.
          </AlertDescription>
        </Alert>
      ) : null}

      {balances.totalExpensePaise === 0 ? (
        <Alert variant="info">
          <AlertTitle>No expenses in this cycle</AlertTitle>
          <AlertDescription>
            Paid, share and balance figures stay at zero until an expense is
            recorded.
            {selectedCycle.status === "active" ? (
              <>
                {" "}
                <Link
                  href={`/rooms/${room.id}/expenses/new`}
                  className="font-medium underline underline-offset-4"
                >
                  Add an expense
                </Link>
                .
              </>
            ) : null}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" aria-hidden />
            Member balances
          </CardTitle>
          <CardDescription>
            Paid and share totals use every expense in {selectedCycle.name}.
            {session.hasConfirmedSettlements
              ? " Confirmed settlement payments are applied."
              : " No confirmed settlements in this cycle yet."}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <BalanceTable
            rows={rows}
            hasOpeningBalances={session.hasOpeningBalances}
            currentUserId={user.id}
          />

          <div className="space-y-3 md:hidden">
            {rows.map(({ balance, member }) => (
              <BalanceCard
                key={balance.userId}
                balance={balance}
                member={member}
                isCurrentUser={balance.userId === user.id}
                hasOpeningBalances={session.hasOpeningBalances}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <SettlementList
          icon={<ArrowUpRight className="size-4" aria-hidden />}
          title="You owe"
          description="Suggested payments from you."
          suggestions={owes}
          memberById={memberById}
          currentUserId={user.id}
          direction="outgoing"
          emptyMessage="You do not owe anything in this cycle."
        />
        <SettlementList
          icon={<TrendingUp className="size-4" aria-hidden />}
          title="Owed to you"
          description="Suggested payments to you."
          suggestions={owedToYou}
          memberById={memberById}
          currentUserId={user.id}
          direction="incoming"
          emptyMessage="Nobody owes you in this cycle."
        />
        <SuggestedTransfers
          snapshot={session}
          selectedCycle={selectedCycle}
          memberById={memberById}
          roomId={room.id}
        />
      </div>
    </>
  );
}

function resolveCycle(cycles: ExpenseCycle[], cycleParam: string | undefined) {
  const requested =
    cycleParam && isUuid(cycleParam)
      ? cycles.find((cycle) => cycle.id === cycleParam)
      : undefined;

  return (
    requested ??
    cycles.find((cycle) => cycle.status === "active") ??
    cycles[0]
  );
}

function signedAmount(paise: number) {
  const amount = formatAmount(paiseToAmount(paise));

  return paise > 0 ? `+${amount}` : amount;
}

function balanceLabel(paise: number) {
  if (paise > 0) return "You get back";
  if (paise < 0) return "You owe";
  return "Settled";
}

function Stat({
  icon,
  label,
  value,
  hint,
  tone = "muted",
}: {
  icon: ReactNode;
  label: string;
  value: string;
  hint: string;
  tone?: "positive" | "negative" | "muted";
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center gap-2 text-muted-foreground">
          {icon}
          <p className="text-xs font-medium tracking-wide uppercase">{label}</p>
        </div>
        <p
          className={cn(
            "mt-2 text-2xl font-semibold tabular-nums",
            tone === "positive" && "text-success",
            tone === "negative" && "text-destructive",
          )}
        >
          {value}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
      </CardContent>
    </Card>
  );
}

function BalanceTable({
  rows,
  currentUserId,
  hasOpeningBalances,
}: {
  rows: {
    balance: MemberBalance;
    member: RoomMemberWithProfile | null;
  }[];
  currentUserId: string;
  hasOpeningBalances: boolean;
}) {
  return (
    <div className="hidden overflow-x-auto rounded-xl border border-border md:block">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="px-4 py-3 font-medium">Member</th>
            <th className="px-4 py-3 text-right font-medium">Paid</th>
            <th className="px-4 py-3 text-right font-medium">Share</th>
            <th className="px-4 py-3 text-right font-medium">Net</th>
            <th className="px-4 py-3 text-right font-medium">Settlements</th>
            <th className="px-4 py-3 text-right font-medium">Remaining</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map(({ balance, member }) => {
            const name = memberName(member);
            const isCurrentUser = balance.userId === currentUserId;

            return (
              <tr key={balance.userId}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
                      {getInitials(name)}
                    </span>
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-medium">
                        <span className="truncate">{name}</span>
                        {isCurrentUser ? (
                          <Badge variant="secondary">You</Badge>
                        ) : null}
                        {member?.status === "inactive" ? (
                          <Badge variant="outline">Left</Badge>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {member?.role === "owner" ? "Owner" : "Member"}
                        {hasOpeningBalances && balance.openingPaise !== 0
                          ? ` · Opening ${signedAmount(balance.openingPaise)}`
                          : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatAmount(paiseToAmount(balance.paidPaise))}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {formatAmount(paiseToAmount(balance.sharePaise))}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {signedAmount(balance.netBeforeSettlementPaise)}
                </td>
                <td className="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums">
                  {balance.settlementsPaidPaise === 0 &&
                  balance.settlementsReceivedPaise === 0 ? (
                    "—"
                  ) : (
                    <div className="space-y-0.5">
                      {balance.settlementsPaidPaise > 0 ? (
                        <p>
                          Paid{" "}
                          {formatAmount(
                            paiseToAmount(balance.settlementsPaidPaise),
                          )}
                        </p>
                      ) : null}
                      {balance.settlementsReceivedPaise > 0 ? (
                        <p>
                          Received{" "}
                          {formatAmount(
                            paiseToAmount(balance.settlementsReceivedPaise),
                          )}
                        </p>
                      ) : null}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <BalanceBadge paise={balance.remainingPaise} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function BalanceCard({
  balance,
  member,
  isCurrentUser,
  hasOpeningBalances,
}: {
  balance: MemberBalance;
  member: RoomMemberWithProfile | null;
  isCurrentUser: boolean;
  hasOpeningBalances: boolean;
}) {
  const name = memberName(member);

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
            {getInitials(name)}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 font-medium">
              <span className="truncate">{name}</span>
              {isCurrentUser ? <Badge variant="secondary">You</Badge> : null}
              {member?.status === "inactive" ? (
                <Badge variant="outline">Left</Badge>
              ) : null}
            </p>
            <p className="text-xs text-muted-foreground">
              {member?.role === "owner" ? "Owner" : "Member"}
            </p>
          </div>
        </div>
        <BalanceBadge paise={balance.remainingPaise} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Paid</dt>
          <dd className="tabular-nums">
            {formatAmount(paiseToAmount(balance.paidPaise))}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Share</dt>
          <dd className="tabular-nums">
            {formatAmount(paiseToAmount(balance.sharePaise))}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Net</dt>
          <dd className="tabular-nums">
            {signedAmount(balance.netBeforeSettlementPaise)}
          </dd>
        </div>
        <div className="flex justify-between gap-2">
          <dt className="text-muted-foreground">Settled</dt>
          <dd className="tabular-nums">
            {balance.settlementsPaidPaise === 0 &&
            balance.settlementsReceivedPaise === 0
              ? "—"
              : formatAmount(
                  paiseToAmount(
                    balance.settlementsPaidPaise -
                      balance.settlementsReceivedPaise,
                  ),
                )}
          </dd>
        </div>
        {hasOpeningBalances && balance.openingPaise !== 0 ? (
          <div className="col-span-2 flex justify-between gap-2">
            <dt className="text-muted-foreground">Opening balance</dt>
            <dd className="tabular-nums">{signedAmount(balance.openingPaise)}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

function BalanceBadge({ paise }: { paise: number }) {
  if (paise === 0) {
    return <Badge variant="success">Settled</Badge>;
  }

  return (
    <div className="text-right">
      <Badge variant={paise > 0 ? "success" : "destructive"}>
        {paise > 0 ? "Gets back" : "Owes"}
      </Badge>
      <p
        className={cn(
          "mt-1 text-sm font-semibold tabular-nums",
          paise > 0 ? "text-success" : "text-destructive",
        )}
      >
        {formatAmount(paiseToAmount(Math.abs(paise)))}
      </p>
    </div>
  );
}

function SettlementList({
  icon,
  title,
  description,
  suggestions,
  memberById,
  currentUserId,
  direction,
  emptyMessage,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  suggestions: { fromUserId: string; toUserId: string; amountPaise: number }[];
  memberById: Map<string, RoomMemberWithProfile>;
  currentUserId: string;
  direction: "outgoing" | "incoming";
  emptyMessage: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {icon}
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <p>{emptyMessage}</p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {suggestions.map((suggestion) => {
              const counterpartId =
                suggestion.fromUserId === currentUserId
                  ? suggestion.toUserId
                  : suggestion.fromUserId;
              const counterpart = memberById.get(counterpartId) ?? null;

              return (
                <li
                  key={`${suggestion.fromUserId}-${suggestion.toUserId}`}
                  className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {memberName(counterpart)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {direction === "outgoing"
                        ? "Suggested payment from you"
                        : "Suggested payment to you"}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatAmount(paiseToAmount(suggestion.amountPaise))}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function SuggestedTransfers({
  snapshot,
  selectedCycle,
  memberById,
  roomId,
}: {
  snapshot: CycleBalanceSnapshot;
  selectedCycle: ExpenseCycle;
  memberById: Map<string, RoomMemberWithProfile>;
  roomId: string;
}) {
  const { suggestions } = snapshot.balances;

  return (
    <Card className="lg:col-span-3">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowLeftRight className="size-4 text-muted-foreground" aria-hidden />
          Suggested transfers
        </CardTitle>
        <CardDescription>
          Deterministic suggestions that settle {selectedCycle.name}. They are
          not payments and do not change balances on their own.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <p>
              {snapshot.balances.totalExpensePaise === 0
                ? "No expenses in this cycle yet, so there is nothing to settle."
                : "Every member is settled for this cycle."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {suggestions.map((suggestion) => {
              const from = memberById.get(suggestion.fromUserId) ?? null;
              const to = memberById.get(suggestion.toUserId) ?? null;

              return (
                <div
                  key={`${suggestion.fromUserId}-${suggestion.toUserId}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <MemberChip member={from} />
                    <ArrowRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                    <MemberChip member={to} />
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge variant="outline">Suggested</Badge>
                    <p className="text-base font-semibold tabular-nums">
                      {formatAmount(paiseToAmount(suggestion.amountPaise))}
                    </p>
                  </div>
                </div>
              );
            })}

            {selectedCycle.status === "active" ? (
              <p className="text-xs text-muted-foreground">
                Record a full or partial payment from the Settlements page.
                Suggestions do not move money on their own.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                This cycle is closed, but its outstanding balances can still be
                settled. Record a payment from the Settlements page.
              </p>
            )}

            <Button asChild variant="outline" size="sm">
              <Link href={`/rooms/${roomId}/settlements?cycle=${selectedCycle.id}`}>
                <Wallet aria-hidden />
                Go to settlements
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function MemberChip({
  member,
}: {
  member: RoomMemberWithProfile | null;
}) {
  const name = memberName(member);

  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-success">
        {getInitials(name)}
      </span>
      <span className="truncate text-sm font-medium">{name}</span>
    </span>
  );
}

function memberName(member: RoomMemberWithProfile | null) {
  return member?.profile?.full_name ?? "FlatMate member";
}

function BalancesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-24 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}
