export type CycleActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialCycleState: CycleActionState = { status: "idle" };
