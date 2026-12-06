export type SettlementActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  paymentId?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialSettlementState: SettlementActionState = {
  status: "idle",
};
