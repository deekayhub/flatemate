import { ArrowLeft, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { ExpenseForm } from "@/components/expenses/expense-form";
import { PageHeader } from "@/components/shared/page-header";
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
  getExpenseCategories,
  hasConfirmedSettlementPayments,
} from "@/lib/expenses/dal";
import { paiseToAmount } from "@/lib/money";
import { getRoomAccess, getRoomMembers, isUuid } from "@/lib/rooms/dal";

export default function EditExpensePage({
  params,
}: {
  params: Promise<{ roomId: string; expenseId: string }>;
}) {
  return (
    <Suspense fallback={<EditExpenseSkeleton />}>
      <EditExpenseContent params={params} />
    </Suspense>
  );
}

async function EditExpenseContent({
  params,
}: {
  params: Promise<{ roomId: string; expenseId: string }>;
}) {
  const { roomId, expenseId } = await params;

  if (!isUuid(roomId) || !isUuid(expenseId)) notFound();

  const [{ room, user }, expense, members, categories] = await Promise.all([
    getRoomAccess(roomId),
    getExpense(roomId, expenseId),
    getRoomMembers(roomId),
    getExpenseCategories(),
  ]);

  if (!expense) notFound();

  const cycleActive = expense.cycle?.status === "active";
  const confirmedSettlements =
    cycleActive && expense.cycle
      ? await hasConfirmedSettlementPayments(expense.cycle.id)
      : false;
  const permitted =
    user.id === expense.created_by || user.id === expense.paid_by;

  if (!expense.cycle || !cycleActive || confirmedSettlements || !permitted) {
    redirect(`/rooms/${room.id}/expenses/${expense.id}`);
  }

  const activeMembers = members.filter((member) => member.status === "active");
  const formMembers = activeMembers.map((member) => ({
    id: member.user_id,
    name: member.profile?.full_name ?? "FlatMate member",
  }));

  const activeMemberIds = new Set(formMembers.map((member) => member.id));

  // Only members who are currently active and already part of this split start
  // selected. Members who left the room cannot stay in the split.
  const participants = Object.fromEntries(
    expense.splits
      .filter((split) => activeMemberIds.has(split.user_id))
      .map((split) => [
        split.user_id,
        expense.split_type === "custom"
          ? paiseToAmount(Math.round(Number(split.share_amount) * 100))
          : "",
      ]),
  );

  return (
    <>
      <PageHeader
        title="Edit expense"
        description={room.name}
        actions={
          <Button asChild variant="outline">
            <Link href={`/rooms/${room.id}/expenses/${expense.id}`}>
              <ArrowLeft aria-hidden />
              Expense details
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Pencil className="size-4 text-muted-foreground" aria-hidden />
              {expense.title}
            </CardTitle>
            <CardDescription>
              The expense, its splits and balances are updated together.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExpenseForm
              mode="edit"
              roomId={room.id}
              expenseId={expense.id}
              cycle={{
                name: expense.cycle.name,
                startDate: expense.cycle.start_date,
                endDate: expense.cycle.end_date,
              }}
              members={formMembers}
              categories={categories.map((category) => ({
                id: category.id,
                name: category.name,
              }))}
              currentUserId={user.id}
              defaults={{
                title: expense.title,
                amount: paiseToAmount(
                  Math.round(Number(expense.amount) * 100),
                ),
                categoryId: expense.category_id,
                paidBy: expense.paid_by,
                expenseDate: expense.expense_date,
                splitType: expense.split_type,
                description: expense.description ?? "",
                participants,
              }}
            />
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle>Editing rules</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Splits are replaced as a set, so the new shares must add up to the
              new amount exactly.
            </p>
            <p>
              The expense must stay inside {expense.cycle.name} (
              {expense.cycle.start_date} to {expense.cycle.end_date}).
            </p>
            <p>
              Closed cycles and cycles with confirmed settlements are read-only.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function EditExpenseSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[40rem] rounded-xl lg:col-span-2" />
        <Skeleton className="h-56 rounded-xl" />
      </div>
    </div>
  );
}
