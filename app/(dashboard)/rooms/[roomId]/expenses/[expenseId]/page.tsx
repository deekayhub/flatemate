import {
  ArrowLeft,
  CalendarDays,
  CalendarRange,
  CircleUser,
  Lock,
  Pencil,
  ReceiptText,
  ShieldCheck,
  Tag,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { DeleteExpenseButton } from "@/components/expenses/delete-expense-button";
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
import {
  getExpense,
  hasConfirmedSettlementPayments,
} from "@/lib/expenses/dal";
import { formatDate, formatDateRange, formatTimestampDate } from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import { getRoomAccess, isUuid } from "@/lib/rooms/dal";
import { getInitials } from "@/lib/utils";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ExpenseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string; expenseId: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ExpenseDetailSkeleton />}>
      <ExpenseDetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ExpenseDetailContent({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string; expenseId: string }>;
  searchParams: SearchParams;
}) {
  const [{ roomId, expenseId }, query] = await Promise.all([
    params,
    searchParams,
  ]);

  if (!isUuid(roomId) || !isUuid(expenseId)) notFound();

  const [{ room, user }, expense] = await Promise.all([
    getRoomAccess(roomId),
    getExpense(roomId, expenseId),
  ]);

  if (!expense) notFound();

  const cycleActive = expense.cycle?.status === "active";
  const confirmedSettlements =
    cycleActive && expense.cycle
      ? await hasConfirmedSettlementPayments(expense.cycle.id)
      : false;

  const canEdit =
    cycleActive &&
    !confirmedSettlements &&
    (user.id === expense.created_by || user.id === expense.paid_by);

  const totalSplitPaise = expense.splits.reduce(
    (total, split) => total + Math.round(Number(split.share_amount) * 100),
    0,
  );

  return (
    <>
      <PageHeader
        title={expense.title}
        description={room.name}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/expenses`}>
                <ArrowLeft aria-hidden />
                Expenses
              </Link>
            </Button>
            {canEdit ? (
              <Button asChild>
                <Link
                  href={`/rooms/${room.id}/expenses/${expense.id}/edit`}
                >
                  <Pencil aria-hidden />
                  Edit
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {typeof query.created === "string" ? (
        <Alert variant="success">
          <AlertTitle>Expense added</AlertTitle>
          <AlertDescription>
            It is included in this cycle&apos;s totals and member balances.
          </AlertDescription>
        </Alert>
      ) : null}

      {typeof query.updated === "string" ? (
        <Alert variant="success">
          <AlertTitle>Expense updated</AlertTitle>
          <AlertDescription>
            The expense, its splits and the affected balances were updated
            together.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
              <div className="min-w-0 space-y-1.5">
                <CardTitle className="flex items-center gap-2">
                  <ReceiptText
                    className="size-4 text-muted-foreground"
                    aria-hidden
                  />
                  Expense
                </CardTitle>
                <CardDescription>
                  {expense.cycle?.name ?? "Expense cycle"}
                  {expense.cycle
                    ? ` · ${formatDateRange(
                        expense.cycle.start_date,
                        expense.cycle.end_date,
                      )}`
                    : ""}
                </CardDescription>
              </div>
              <div className="text-right">
                <p className="text-2xl font-semibold tabular-nums">
                  {formatAmount(expense.amount)}
                </p>
                <Badge
                  variant={expense.split_type === "equal" ? "info" : "warning"}
                >
                  {expense.split_type === "equal" ? "Equal split" : "Custom split"}
                </Badge>
              </div>
            </CardHeader>

            {expense.description ? (
              <CardContent>
                <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
                  {expense.description}
                </p>
              </CardContent>
            ) : null}

            <CardContent>
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-medium">Split between</p>
                <span className="text-xs text-muted-foreground">
                  {expense.splits.length} member
                  {expense.splits.length === 1 ? "" : "s"}
                </span>
              </div>

              {expense.splits.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
                  No split shares are recorded for this expense.
                </p>
              ) : (
                <ul className="divide-y divide-border">
                  {expense.splits.map((split) => {
                    const name =
                      split.profile?.full_name ?? "FlatMate member";

                    return (
                      <li
                        key={split.id}
                        className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                      >
                        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-success">
                          {getInitials(name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">
                            {name}
                            {split.user_id === expense.paid_by ? (
                              <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                (paid)
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <p className="text-sm font-medium tabular-nums">
                          {formatAmount(split.share_amount)}
                        </p>
                      </li>
                    );
                  })}
                  <li className="flex items-center justify-between gap-3 pt-2.5 text-sm">
                    <span className="text-muted-foreground">Total split</span>
                    <span className="font-semibold tabular-nums">
                      {formatAmount(paiseToAmount(totalSplitPaise))}
                    </span>
                  </li>
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Tag className="size-4 text-muted-foreground" aria-hidden />
                Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <Detail
                label="Category"
                value={expense.category?.name ?? "Uncategorised"}
              />
              <Detail
                label="Paid by"
                value={expense.payer?.full_name ?? "FlatMate member"}
              />
              <Detail
                label="Expense date"
                value={
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" aria-hidden />
                    {formatDate(expense.expense_date)}
                  </span>
                }
              />
              <Detail
                label="Cycle"
                value={
                  <span className="inline-flex items-center gap-1">
                    <CalendarRange className="size-3.5" aria-hidden />
                    {expense.cycle?.name ?? "—"}
                  </span>
                }
              />
              <Detail
                label="Created by"
                value={
                  <span className="inline-flex items-center gap-1">
                    <CircleUser className="size-3.5" aria-hidden />
                    {expense.creator?.full_name ?? "FlatMate member"}
                  </span>
                }
              />
              <Detail
                label="Added"
                value={formatTimestampDate(expense.created_at)}
              />
              {expense.updated_at !== expense.created_at ? (
                <Detail
                  label="Updated"
                  value={formatTimestampDate(expense.updated_at)}
                />
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck
                  className="size-4 text-muted-foreground"
                  aria-hidden
                />
                Actions
              </CardTitle>
              <CardDescription>
                {canEdit
                  ? "You created or paid for this expense, so you can change it while the cycle is open."
                  : "Editing and deletion are unavailable."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {canEdit ? (
                <>
                  <Button asChild className="w-full">
                    <Link
                      href={`/rooms/${room.id}/expenses/${expense.id}/edit`}
                    >
                      <Pencil aria-hidden />
                      Edit expense
                    </Link>
                  </Button>
                  <DeleteExpenseButton
                    roomId={room.id}
                    expenseId={expense.id}
                    title={expense.title}
                  />
                </>
              ) : (
                <div className="flex gap-2.5 rounded-lg border border-border bg-muted/40 p-3">
                  <Lock
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <p className="text-xs leading-5 text-muted-foreground">
                    {!cycleActive
                      ? "This expense is in a closed cycle, so it is read-only. Closed cycle history stays available for everyone."
                      : confirmedSettlements
                        ? "Confirmed settlements already use this cycle's totals, so this expense cannot be changed silently."
                        : "Only the person who created or paid for this expense can edit or delete it."}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right break-words">{value}</span>
    </div>
  );
}

function ExpenseDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Skeleton className="h-96 rounded-xl" />
        </div>
        <div className="space-y-4">
          <Skeleton className="h-72 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      </div>
    </div>
  );
}
