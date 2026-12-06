export type ExpenseActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialExpenseState: ExpenseActionState = { status: "idle" };
