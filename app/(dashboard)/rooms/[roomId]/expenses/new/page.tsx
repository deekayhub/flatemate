import { ArrowLeft, CalendarRange, Plus, ReceiptText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EmptyState } from "@/components/shared/empty-state";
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
import { ExpenseForm } from "@/components/expenses/expense-form";
import { getExpenseCategories } from "@/lib/expenses/dal";
import { todayIsoDate } from "@/lib/format";
import { getActiveCycle, getRoomAccess, getRoomMembers, isUuid } from "@/lib/rooms/dal";

export default function NewExpensePage({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  return (
    <Suspense fallback={<NewExpenseSkeleton />}>
      <NewExpenseContent params={params} />
    </Suspense>
  );
}

async function NewExpenseContent({
  params,
}: {
  params: Promise<{ roomId: string }>;
}) {
  const { roomId } = await params;

  if (!isUuid(roomId)) notFound();

  const [{ room, membership, user }, cycle, members, categories] =
    await Promise.all([
      getRoomAccess(roomId),
      getActiveCycle(roomId),
      getRoomMembers(roomId),
      getExpenseCategories(),
    ]);

  const activeMembers = members.filter((member) => member.status === "active");

  if (!cycle) {
    return (
      <>
        <PageHeader
          title="Add expense"
          description={room.name}
          actions={
            <Button asChild variant="outline">
              <Link href={`/rooms/${room.id}/expenses`}>
                <ArrowLeft aria-hidden />
                Expenses
              </Link>
            </Button>
          }
        />
        <EmptyState
          icon={CalendarRange}
          title="No active cycle"
          description={
            membership.role === "owner"
              ? "Create the next expense cycle before adding expenses. Every expense must be dated inside the active cycle."
              : "The room owner needs to start the next expense cycle before expenses can be added."
          }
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

  const today = todayIsoDate();
  const defaultDate =
    today < cycle.start_date
      ? cycle.start_date
      : today > cycle.end_date
        ? cycle.end_date
        : today;

  const formMembers = activeMembers.map((member) => ({
    id: member.user_id,
    name: member.profile?.full_name ?? "FlatMate member",
  }));

  return (
    <>
      <PageHeader
        title="Add expense"
        description={room.name}
        actions={
          <Button asChild variant="outline">
            <Link href={`/rooms/${room.id}/expenses`}>
              <ArrowLeft aria-hidden />
              Expenses
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="size-4 text-muted-foreground" aria-hidden />
              New expense
            </CardTitle>
            <CardDescription>
              Dated inside {cycle.name} (
              {cycle.start_date} to {cycle.end_date}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ExpenseForm
              mode="create"
              roomId={room.id}
              cycle={{
                name: cycle.name,
                startDate: cycle.start_date,
                endDate: cycle.end_date,
              }}
              members={formMembers}
              categories={categories.map((category) => ({
                id: category.id,
                name: category.name,
              }))}
              currentUserId={user.id}
              defaults={{
                title: "",
                amount: "",
                categoryId: categories[0]?.id ?? "",
                paidBy: user.id,
                expenseDate: defaultDate,
                splitType: "equal",
                description: "",
                participants: Object.fromEntries(
                  formMembers.map((member) => [member.id, ""]),
                ),
              }}
            />
          </CardContent>
        </Card>

        <Card className="self-start">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ReceiptText className="size-4 text-muted-foreground" aria-hidden />
              Split rules
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              The total split must equal the expense amount exactly. Equal
              splits are calculated in paise so rounding never loses money.
            </p>
            <p>
              The payer does not have to be included in the split. Every
              participant must be an active member of this room.
            </p>
            <p>
              Expenses can be edited or deleted by the person who created or
              paid for them while the cycle is open.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function NewExpenseSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-16 w-64" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[40rem] rounded-xl lg:col-span-2" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  );
}
