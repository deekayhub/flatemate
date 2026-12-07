export type SettingsActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const initialSettingsState: SettingsActionState = { status: "idle" };
