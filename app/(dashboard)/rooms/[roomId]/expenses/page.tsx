import {
  CalendarDays,
  CalendarRange,
  ChevronRight,
  FilterX,
  Plus,
  ReceiptText,
  Search,
  Tag,
  Users,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getExpenses,
  getExpenseCategories,
  type ExpenseWithMeta,
} from "@/lib/expenses/dal";
import { formatDate, formatDateRange } from "@/lib/format";
import { formatAmount, paiseToAmount } from "@/lib/money";
import { getExpenseCycles } from "@/lib/cycles/dal";
import {
  getRoomAccess,
  getRoomMembers,
  isUuid,
  type RoomMemberWithProfile,
} from "@/lib/rooms/dal";
import type { SplitType } from "@/types/database";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

function single(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default function ExpensesPage({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: SearchParams;
}) {
  return (
    <Suspense fallback={<ExpensesSkeleton />}>
      <ExpensesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ExpensesContent({
  params,
  searchParams,
}: {
  params: Promise<{ roomId: string }>;
  searchParams: SearchParams;
}) {
  const [{ roomId }, query] = await Promise.all([params, searchParams]);

  if (!isUuid(roomId)) notFound();

  const [{ room, membership }, cycles, categories, members] = await Promise.all(
    [
      getRoomAccess(roomId),
      getExpenseCycles(roomId),
      getExpenseCategories(),
      getRoomMembers(roomId),
    ],
  );

  const activeMembers = members.filter((member) => member.status === "active");
  const activeCycle = cycles.find((cycle) => cycle.status === "active") ?? null;

  const cycleParam = single(query.cycle);
  const cycleId =
    cycleParam === "all"
      ? undefined
      : cycleParam && isUuid(cycleParam)
        ? cycleParam
        : activeCycle?.id;

  const categoryParam = single(query.category);
  const payerParam = single(query.payer);
  const fromParam = single(query.from);
  const toParam = single(query.to);
  const splitParam = single(query.split);
  const searchParam = single(query.search)?.trim().slice(0, 80);

  const filters = {
    cycleId,
    categoryId:
      categoryParam && isUuid(categoryParam) ? categoryParam : undefined,
    paidBy: payerParam && isUuid(payerParam) ? payerParam : undefined,
    from: fromParam && isoDatePattern.test(fromParam) ? fromParam : undefined,
    to: toParam && isoDatePattern.test(toParam) ? toParam : undefined,
    splitType:
      splitParam === "equal" || splitParam === "custom"
        ? (splitParam as SplitType)
        : undefined,
    search: searchParam || undefined,
  };

  const expenses = await getExpenses(roomId, filters);
  const selectedCycle = cycles.find((cycle) => cycle.id === cycleId) ?? null;
  const cycleLabel =
    cycleParam === "all"
      ? "All cycles"
      : selectedCycle?.name ?? activeCycle?.name ?? "All cycles";

  const totalPaise = expenses.reduce(
    (total, expense) => total + Math.round(Number(expense.amount) * 100),
    0,
  );

  const filtersActive = Boolean(
    searchParam ||
      (cycleParam && cycleParam !== "all") ||
      filters.categoryId ||
      filters.paidBy ||
      filters.from ||
      filters.to ||
      filters.splitType,
  );

  const memberById = new Map(members.map((member) => [member.user_id, member]));

  return (
    <>
      <PageHeader
        title="Expenses"
        description={room.name}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/cycles`}>
                <CalendarRange aria-hidden />
                Cycles
              </Link>
            </Button>
            {activeCycle ? (
              <Button asChild>
                <Link href={`/rooms/${room.id}/expenses/new`}>
                  <Plus aria-hidden />
                  Add expense
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {single(query.deleted) ? (
        <Alert variant="success">
          <AlertTitle>Expense deleted</AlertTitle>
          <AlertDescription>
            The expense was removed from the list and balances. Its audit record
            is preserved.
          </AlertDescription>
        </Alert>
      ) : null}

      {!activeCycle ? (
        <Alert variant="warning">
          <AlertTitle>No active cycle</AlertTitle>
          <AlertDescription>
            {membership.role === "owner"
              ? "Expense entry is paused. Create the next cycle to start adding expenses again."
              : "Expense entry is paused until the room owner starts the next cycle."}{" "}
            <Link
              href={`/rooms/${room.id}/cycles`}
              className="font-medium underline underline-offset-4"
            >
              Go to cycles
            </Link>
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CalendarRange className="size-4 text-muted-foreground" aria-hidden />
            {cycleLabel}
          </CardTitle>
          <CardDescription>
            {cycleParam === "all" || !selectedCycle
              ? "Every cycle in this room, newest first."
              : `${formatDateRange(
                  selectedCycle.start_date,
                  selectedCycle.end_date,
                )} · ${selectedCycle.status === "active" ? "Active" : "Closed"}`}
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form
            method="get"
            action={`/rooms/${room.id}/expenses`}
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="space-y-1.5 lg:col-span-2">
              <Label htmlFor="expenseSearch">Search</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="expenseSearch"
                  name="search"
                  defaultValue={searchParam ?? ""}
                  placeholder="Search expense titles"
                  className="pl-9"
                  maxLength={80}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expenseCycleFilter">Cycle</Label>
              <NativeSelect
                id="expenseCycleFilter"
                name="cycle"
                defaultValue={
                  cycleParam === "all" || !cycleId ? "all" : cycleId
                }
              >
                {activeCycle ? (
                  <option value={activeCycle.id}>Current cycle</option>
                ) : null}
                <option value="all">All cycles</option>
                {cycles
                  .filter((cycle) => cycle.id !== activeCycle?.id)
                  .map((cycle) => (
                    <option key={cycle.id} value={cycle.id}>
                      {cycle.name}
                      {cycle.status === "closed" ? " (closed)" : ""}
                    </option>
                  ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expenseCategoryFilter">Category</Label>
              <NativeSelect
                id="expenseCategoryFilter"
                name="category"
                defaultValue={filters.categoryId ?? ""}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expensePayerFilter">Paid by</Label>
              <NativeSelect
                id="expensePayerFilter"
                name="payer"
                defaultValue={filters.paidBy ?? ""}
              >
                <option value="">Anyone</option>
                {activeMembers.map((member) => (
                  <option key={member.user_id} value={member.user_id}>
                    {member.profile?.full_name ?? "FlatMate member"}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expenseSplitFilter">Split</Label>
              <NativeSelect
                id="expenseSplitFilter"
                name="split"
                defaultValue={filters.splitType ?? ""}
              >
                <option value="">Any split</option>
                <option value="equal">Equal</option>
                <option value="custom">Custom</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expenseFromFilter">From</Label>
              <Input
                id="expenseFromFilter"
                name="from"
                type="date"
                defaultValue={filters.from ?? ""}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="expenseToFilter">To</Label>
              <Input
                id="expenseToFilter"
                name="to"
                type="date"
                defaultValue={filters.to ?? ""}
              />
            </div>

            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit">Apply filters</Button>
              <Button asChild variant="ghost">
                <Link href={`/rooms/${room.id}/expenses`}>
                  <FilterX aria-hidden />
                  Clear
                </Link>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Summary label="Expenses" value={String(expenses.length)} />
        <Summary label="Filtered total" value={formatAmount(paiseToAmount(totalPaise))} />
        <Summary
          label="Cycle"
          value={cycleLabel}
        />
      </div>

      {expenses.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title={filtersActive ? "No expenses found" : "No expenses yet"}
          description={
            filtersActive
              ? "Try a different search or clear the filters to see every expense."
              : "Record the first shared expense for this room. It will appear here and in balances."
          }
          action={
            filtersActive ? (
              <Button asChild variant="outline">
                <Link href={`/rooms/${room.id}/expenses`}>
                  <FilterX aria-hidden />
                  Clear filters
                </Link>
              </Button>
            ) : activeCycle ? (
              <Button asChild>
                <Link href={`/rooms/${room.id}/expenses/new`}>
                  <Plus aria-hidden />
                  Add your first expense
                </Link>
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ExpenseTable
            expenses={expenses}
            roomId={room.id}
            memberById={memberById}
          />
          <div className="space-y-3 md:hidden">
            {expenses.map((expense) => (
              <ExpenseCard
                key={expense.id}
                expense={expense}
                roomId={room.id}
                payerName={expense.payer?.full_name ?? "FlatMate member"}
              />
            ))}
          </div>
        </>
      )}
    </>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </p>
        <p className="mt-1 truncate text-lg font-semibold" title={value}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}

function ExpenseTable({
  expenses,
  roomId,
  memberById,
}: {
  expenses: ExpenseWithMeta[];
  roomId: string;
  memberById: Map<string, RoomMemberWithProfile>;
}) {
  return (
    <div className="hidden overflow-hidden rounded-xl border border-border bg-card md:block">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            <th className="px-4 py-3 font-medium">Expense</th>
            <th className="px-4 py-3 font-medium">Category</th>
            <th className="px-4 py-3 font-medium">Paid by</th>
            <th className="px-4 py-3 font-medium">Date</th>
            <th className="px-4 py-3 font-medium">Split</th>
            <th className="px-4 py-3 text-right font-medium">Amount</th>
            <th className="w-10 px-2 py-3">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {expenses.map((expense) => {
            const payerName =
              expense.payer?.full_name ??
              memberById.get(expense.paid_by)?.profile?.full_name ??
              "FlatMate member";

            return (
              <tr key={expense.id} className="hover:bg-muted/30">
                <td className="max-w-72 px-4 py-3">
                  <Link
                    href={`/rooms/${roomId}/expenses/${expense.id}`}
                    className="block min-w-0"
                  >
                    <span className="block truncate font-medium">
                      {expense.title}
                    </span>
                    {expense.description ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {expense.description}
                      </span>
                    ) : null}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="outline">
                    <Tag aria-hidden />
                    {expense.category?.name ?? "Uncategorised"}
                  </Badge>
                </td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5">
                    <Users
                      className="size-3 text-muted-foreground"
                      aria-hidden
                    />
                    {payerName}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">
                  {formatDate(expense.expense_date)}
                </td>
                <td className="px-4 py-3">
                  <Badge
                    variant={expense.split_type === "equal" ? "info" : "warning"}
                  >
                    {expense.split_type === "equal" ? "Equal" : "Custom"}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                  {formatAmount(expense.amount)}
                </td>
                <td className="px-2 py-3">
                  <Link
                    href={`/rooms/${roomId}/expenses/${expense.id}`}
                    aria-label={`Open ${expense.title}`}
                    className="flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <ChevronRight className="size-4" aria-hidden />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ExpenseCard({
  expense,
  roomId,
  payerName,
}: {
  expense: ExpenseWithMeta;
  roomId: string;
  payerName: string;
}) {
  return (
    <Link
      href={`/rooms/${roomId}/expenses/${expense.id}`}
      className="block rounded-xl border border-border bg-card p-4 transition-colors hover:bg-muted/40"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{expense.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {expense.category?.name ?? "Uncategorised"} · Paid by {payerName}
          </p>
        </div>
        <p className="shrink-0 font-semibold tabular-nums">
          {formatAmount(expense.amount)}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <CalendarDays className="size-3" aria-hidden />
          {formatDate(expense.expense_date)}
        </span>
        <Badge variant={expense.split_type === "equal" ? "info" : "warning"}>
          {expense.split_type === "equal" ? "Equal" : "Custom"}
        </Badge>
      </div>
    </Link>
  );
}

function ExpensesSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <Skeleton className="h-56 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-24 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-xl" />
    </div>
  );
}
