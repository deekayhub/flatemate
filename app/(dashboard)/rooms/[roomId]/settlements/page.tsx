import {
  ArrowRight,
  CalendarRange,
  CheckCircle2,
  HandCoins,
  Inbox,
  ReceiptText,
  Scale,
  Send,
  Wallet,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { PaymentDecision } from "@/components/settlements/payment-decision";
import { RecordPaymentForm } from "@/components/settlements/record-payment-form";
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
import { getCycleBalances } from "@/lib/balances/dal";
import type { SettlementSuggestion } from "@/lib/balances/engine";
import { getExpenseCycles } from "@/lib/cycles/dal";
import {
  formatDate,
  formatDateRange,
  formatDateTime,
  formatTimestampDate,
  todayIsoDate,
} from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import {
  getRoomAccess,
  getRoomMembers,
  isUuid,
  type RoomMemberWithProfile,
} from "@/lib/rooms/dal";
import {
  findSettlementThread,
  getCycleSettlements,
  type SettlementPaymentView,
  type SettlementThreadView,
} from "@/lib/settlements/dal";
import { cn, getInitials } from "@/lib/utils";
import type { ExpenseCycle, PaymentStatus } from "@/types/database";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

type DecoratedSuggestion = SettlementSuggestion & {
  thread: SettlementThreadView | null;
  pendingPaise: number;
  availablePaise: number;
};

function single(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default function SettlementsPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<SettlementsSkeleton />}>
      <SettlementsContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function SettlementsContent({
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
          title="Settlements"
          description={room.name}
          actions={
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}`}>
                <ArrowRight aria-hidden />
                Overview
              </Link>
            </Button>
          }
        />
        <EmptyState
          icon={HandCoins}
          title="No expense cycles yet"
          description="Settlements appear after the first expense cycle starts and members record shared expenses."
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
  const [snapshot, threads] = await Promise.all([
    getCycleBalances(
      room.id,
      selectedCycle.id,
      members.map((member) => ({ userId: member.user_id })),
    ),
    getCycleSettlements(room.id, selectedCycle.id),
  ]);

  const memberById = new Map(
    members.map((member) => [member.user_id, member]),
  );
  const suggestionRows: DecoratedSuggestion[] = snapshot.balances.suggestions
    .map((suggestion) => {
      const thread = findSettlementThread(
        threads,
        suggestion.fromUserId,
        suggestion.toUserId,
      );
      const pendingPaise = thread?.pendingPaise ?? 0;
      const threadLimit = thread
        ? Math.min(suggestion.amountPaise, thread.remainingPaise)
        : suggestion.amountPaise;

      return {
        ...suggestion,
        thread,
        pendingPaise,
        availablePaise: Math.max(0, threadLimit - pendingPaise),
      };
    })
    .sort(
      (a, b) =>
        suggestionRank(a, user.id) - suggestionRank(b, user.id) ||
        b.amountPaise - a.amountPaise,
    );

  const awaitingConfirmation = paymentList(threads)
    .filter(
      (entry) =>
        entry.payment.status === "submitted" &&
        entry.thread.to_user_id === user.id,
    )
    .sort(byCreatedAt);

  const submittedByMe = paymentList(threads)
    .filter(
      (entry) =>
        entry.payment.status === "submitted" &&
        entry.thread.from_user_id === user.id,
    )
    .sort(byCreatedAt);

  const confirmedHistory = paymentList(threads)
    .filter((entry) => entry.payment.status === "confirmed")
    .sort(byDecisionTime);

  const rejectedHistory = paymentList(threads)
    .filter((entry) => entry.payment.status === "rejected")
    .sort(byDecisionTime);

  const myBalance =
    snapshot.balances.members.find(
      (balance) => balance.userId === user.id,
    ) ?? null;
  const myRemainingPaise = myBalance?.remainingPaise ?? 0;

  return (
    <>
      <PageHeader
        title="Settlements"
        description={room.name}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/balances`}>
                <Scale aria-hidden />
                Balances
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/expenses`}>
                <ReceiptText aria-hidden />
                Expenses
              </Link>
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <HandCoins className="size-4 text-muted-foreground" aria-hidden />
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
            action={`/rooms/${room.id}/settlements`}
            className="flex items-end gap-2"
          >
            <div className="space-y-1.5">
              <Label htmlFor="settlementCycle">Cycle</Label>
              <NativeSelect
                id="settlementCycle"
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

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          icon={<Wallet className="size-4" aria-hidden />}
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
        <Stat
          icon={<Inbox className="size-4" aria-hidden />}
          label="Awaiting your confirmation"
          value={String(awaitingConfirmation.length)}
          hint={
            awaitingConfirmation.length === 0
              ? "Nothing to review"
              : `${formatAmount(
                  paidTotal(awaitingConfirmation),
                )} submitted to you`
          }
        />
        <Stat
          icon={<Send className="size-4" aria-hidden />}
          label="Payments you submitted"
          value={String(submittedByMe.length)}
          hint={
            submittedByMe.length === 0
              ? "Nothing pending"
              : `${formatAmount(paidTotal(submittedByMe))} pending confirmation`
          }
        />
      </div>

      {snapshot.balances.totalExpensePaise === 0 ? (
        <Alert variant="info">
          <AlertTitle>No expenses in this cycle</AlertTitle>
          <AlertDescription>
            Settlement suggestions appear once expenses create balances.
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

      <SuggestedPayments
        suggestions={suggestionRows}
        roomId={room.id}
        cycleId={selectedCycle.id}
        currentUserId={user.id}
        memberById={memberById}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Inbox className="size-4 text-muted-foreground" aria-hidden />
            Awaiting your confirmation
            {awaitingConfirmation.length > 0 ? (
              <Badge variant="warning">
                {awaitingConfirmation.length}
              </Badge>
            ) : null}
          </CardTitle>
          <CardDescription>
            Confirm only after the money has reached you. Confirming applies the
            payment to balances exactly once.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {awaitingConfirmation.length === 0 ? (
            <EmptyRow message="No payments are waiting for your confirmation." />
          ) : (
            <ul className="space-y-3">
              {awaitingConfirmation.map(({ payment, thread }) => (
                <li
                  key={payment.id}
                  className="space-y-3 rounded-xl border border-warning/30 bg-warning/5 p-4"
                >
                  <PaymentSummary
                    payment={payment}
                    showPeople
                    status="submitted"
                    subtitle={`Submitted by ${personName(payment.submitter)}`}
                  />
                  <PaymentDecision
                    roomId={room.id}
                    cycleId={selectedCycle.id}
                    paymentId={payment.id}
                    payerName={personName(payment.submitter)}
                    amountLabel={formatAmount(payment.amount)}
                  />
                  <p className="text-xs text-muted-foreground">
                    {personName(thread.payer)} → {personName(thread.receiver)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="size-4 text-muted-foreground" aria-hidden />
            Payments you submitted
          </CardTitle>
          <CardDescription>
            These payments are waiting for the receiver to confirm. They do not
            change balances yet.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {submittedByMe.length === 0 ? (
            <EmptyRow message="You have no payments awaiting confirmation." />
          ) : (
            <ul className="divide-y divide-border">
              {submittedByMe.map(({ payment, thread }) => (
                <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
                  <PaymentSummary
                    payment={payment}
                    showPeople
                    status="submitted"
                    subtitle={`Waiting for ${personName(
                      thread.receiver,
                    )} to confirm`}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle2
                className="size-4 text-success"
                aria-hidden
              />
              Confirmed history
            </CardTitle>
            <CardDescription>
              Confirmed payments have been applied to balances.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {confirmedHistory.length === 0 ? (
              <EmptyRow message="No confirmed payments in this cycle yet." />
            ) : (
              <ul className="divide-y divide-border">
                {confirmedHistory.map(({ payment }) => (
                  <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
                    <PaymentSummary
                      payment={payment}
                      showPeople
                      status="confirmed"
                      subtitle={decisionLine(
                        "Confirmed",
                        payment.confirmed_by,
                        payment.confirmed_at,
                        payment,
                        payment.payer,
                        payment.receiver,
                      )}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <XCircle
                className="size-4 text-destructive"
                aria-hidden
              />
              Rejected history
            </CardTitle>
            <CardDescription>
              Rejected payments stay in history and never change balances.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {rejectedHistory.length === 0 ? (
              <EmptyRow message="No rejected payments in this cycle." />
            ) : (
              <ul className="divide-y divide-border">
                {rejectedHistory.map(({ payment }) => (
                  <li key={payment.id} className="py-3 first:pt-0 last:pb-0">
                    <PaymentSummary
                      payment={payment}
                      showPeople
                      status="rejected"
                      subtitle={decisionLine(
                        "Rejected",
                        payment.confirmed_by,
                        payment.confirmed_at,
                        payment,
                        payment.payer,
                        payment.receiver,
                      )}
                    />
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function SuggestedPayments({
  suggestions,
  roomId,
  cycleId,
  currentUserId,
  memberById,
}: {
  suggestions: DecoratedSuggestion[];
  roomId: string;
  cycleId: string;
  currentUserId: string;
  memberById: Map<string, RoomMemberWithProfile>;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HandCoins className="size-4 text-muted-foreground" aria-hidden />
          Suggested payments
        </CardTitle>
        <CardDescription>
          Deterministic suggestions for this cycle. Suggestions are not
          payments: record one, then the receiver confirms it.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {suggestions.length === 0 ? (
          <EmptyRow
            icon={<CheckCircle2 className="size-4 text-success" aria-hidden />}
            message="Every member is settled for this cycle."
          />
        ) : (
          <ul className="space-y-3">
            {suggestions.map((suggestion) => {
              const payer = memberById.get(suggestion.fromUserId) ?? null;
              const receiver = memberById.get(suggestion.toUserId) ?? null;
              const isPayer = suggestion.fromUserId === currentUserId;
              const isReceiver = suggestion.toUserId === currentUserId;
              const amountPaise =
                suggestion.availablePaise > 0
                  ? suggestion.availablePaise
                  : suggestion.amountPaise;

              return (
                <li
                  key={`${suggestion.fromUserId}-${suggestion.toUserId}`}
                  className="space-y-3 rounded-xl border border-border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <MemberChip member={payer} />
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                      <MemberChip member={receiver} />
                    </div>
                    <div className="flex items-center gap-2">
                      {suggestion.pendingPaise > 0 ? (
                        <Badge variant="warning">Awaiting confirmation</Badge>
                      ) : (
                        <Badge variant="outline">Suggested</Badge>
                      )}
                      <p className="text-base font-semibold tabular-nums">
                        {formatAmount(paiseToAmount(amountPaise))}
                      </p>
                    </div>
                  </div>

                  {suggestion.pendingPaise > 0 ? (
                    <p className="text-xs text-muted-foreground">
                      {formatAmount(paiseToAmount(suggestion.pendingPaise))}{" "}
                      already submitted
                      {suggestion.availablePaise > 0
                        ? ` · ${formatAmount(
                            paiseToAmount(suggestion.availablePaise),
                          )} still available to record`
                        : " · wait for the receiver to confirm before recording more"}
                    </p>
                  ) : null}

                  {isPayer && suggestion.availablePaise > 0 ? (
                    <RecordPaymentForm
                      key={`${suggestion.fromUserId}-${suggestion.toUserId}-${suggestion.availablePaise}`}
                      roomId={roomId}
                      cycleId={cycleId}
                      toUserId={suggestion.toUserId}
                      receiverName={personName(receiver)}
                      availablePaise={suggestion.availablePaise}
                      defaultPaymentDate={todayIsoDate()}
                    />
                  ) : isPayer ? (
                    <p className="text-xs text-muted-foreground">
                      The receiver needs to confirm the submitted payment before
                      you can record more.
                    </p>
                  ) : isReceiver ? (
                    <p className="text-xs text-muted-foreground">
                      Only {personName(payer)} can record this payment. You will
                      see it here for confirmation.
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Only {personName(payer)} can record this payment.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function PaymentSummary({
  payment,
  showPeople,
  status,
  subtitle,
}: {
  payment: SettlementPaymentView;
  showPeople?: boolean;
  status: PaymentStatus;
  subtitle: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        {showPeople ? (
          <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium">
            <span>{personName(payment.payer)}</span>
            <ArrowRight
              className="size-3.5 text-muted-foreground"
              aria-hidden
            />
            <span>{personName(payment.receiver)}</span>
          </p>
        ) : null}
        <p className="text-sm font-semibold tabular-nums">
          {formatAmount(payment.amount)}
        </p>
        <p className="text-xs text-muted-foreground">
          Paid {formatDate(payment.payment_date)} · {subtitle}
        </p>
        {payment.note ? (
          <p className="rounded-md border border-border bg-muted/40 px-2 py-1 text-xs text-muted-foreground">
            {payment.note}
          </p>
        ) : null}
      </div>
      <StatusBadge status={status} />
    </div>
  );
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  if (status === "confirmed") {
    return <Badge variant="success">Confirmed</Badge>;
  }

  if (status === "rejected") {
    return <Badge variant="destructive">Rejected</Badge>;
  }

  return <Badge variant="warning">Awaiting confirmation</Badge>;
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

function EmptyRow({
  message,
  icon,
}: {
  message: string;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground">
      {icon ?? (
        <CheckCircle2
          className="mt-0.5 size-4 shrink-0 text-success"
          aria-hidden
        />
      )}
      <p>{message}</p>
    </div>
  );
}

function MemberChip({
  member,
}: {
  member: RoomMemberWithProfile | null;
}) {
  const name = personName(member);

  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-success">
        {getInitials(name)}
      </span>
      <span className="truncate text-sm font-medium">{name}</span>
    </span>
  );
}

function personName(
  person: { profile?: { full_name: string } | null; full_name?: string } | null,
) {
  if (!person) return "FlatMate member";
  if ("full_name" in person && person.full_name) return person.full_name;
  return person.profile?.full_name ?? "FlatMate member";
}

function paymentList(threads: SettlementThreadView[]) {
  return threads.flatMap((thread) =>
    thread.payments.map((payment) => ({ payment, thread })),
  );
}

function paidTotal(
  entries: { payment: SettlementPaymentView }[],
) {
  return paiseToAmount(
    entries.reduce(
      (total, entry) => total + Math.round(Number(entry.payment.amount) * 100),
      0,
    ),
  );
}

function byCreatedAt(
  a: { payment: SettlementPaymentView },
  b: { payment: SettlementPaymentView },
) {
  return (
    new Date(b.payment.created_at).getTime() -
    new Date(a.payment.created_at).getTime()
  );
}

function byDecisionTime(
  a: { payment: SettlementPaymentView },
  b: { payment: SettlementPaymentView },
) {
  const first = a.payment.confirmed_at ?? a.payment.created_at;
  const second = b.payment.confirmed_at ?? b.payment.created_at;

  return new Date(second).getTime() - new Date(first).getTime();
}

function suggestionRank(suggestion: SettlementSuggestion, userId: string) {
  if (suggestion.fromUserId === userId) return 0;
  if (suggestion.toUserId === userId) return 1;
  return 2;
}

function decisionLine(
  verb: string,
  confirmedBy: string | null,
  confirmedAt: string | null,
  payment: SettlementPaymentView,
  payer: SettlementPaymentView["payer"],
  receiver: SettlementPaymentView["receiver"],
) {
  const person =
    confirmedBy === payer?.id
      ? personName(payer)
      : confirmedBy === receiver?.id
        ? personName(receiver)
        : personName(payment.confirmer);

  if (!confirmedAt) return `${verb} · ${formatTimestampDate(payment.created_at)}`;

  return `${verb} by ${person} · ${formatDateTime(confirmedAt)}`;
}

function balanceLabel(paise: number) {
  if (paise > 0) return "You get back";
  if (paise < 0) return "You owe";
  return "Settled";
}

function signedAmount(paise: number) {
  const amount = formatAmount(paiseToAmount(paise));

  return paise > 0 ? `+${amount}` : amount;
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

function SettlementsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-24 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
        <Skeleton className="h-28 rounded-xl" />
      </div>
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-48 rounded-xl" />
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}
