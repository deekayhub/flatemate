export type InvitationLink = {
  id: string;
  url: string;
  expiresAt: string;
};

export type RoomActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  invitation?: InvitationLink;
};

export const initialRoomState: RoomActionState = { status: "idle" };
