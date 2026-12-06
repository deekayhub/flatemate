export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type TableDefinition<Row, Insert = Partial<Row>, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type RoomStatus = "active" | "archived";
export type MemberRole = "owner" | "member";
export type MemberStatus = "active" | "inactive";
export type InvitationStatus = "active" | "revoked" | "expired" | "exhausted";
export type CycleStatus = "active" | "closed";
export type SplitType = "equal" | "custom";
export type SettlementStatus = "open" | "completed" | "cancelled";
export type PaymentStatus = "submitted" | "confirmed" | "rejected";

export type Profile = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type Room = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  max_members: number;
  status: RoomStatus;
  created_at: string;
  updated_at: string;
};

export type RoomMember = {
  id: string;
  room_id: string;
  user_id: string;
  role: MemberRole;
  status: MemberStatus;
  joined_at: string;
  left_at: string | null;
};

export type RoomInvitation = {
  id: string;
  room_id: string;
  token_hash: string;
  created_by: string;
  expires_at: string;
  max_uses: number | null;
  use_count: number;
  status: InvitationStatus;
  created_at: string;
};

export type ExpenseCategory = {
  id: string;
  name: string;
  icon: string | null;
  is_system: boolean;
  created_at: string;
};

export type ExpenseCycle = {
  id: string;
  room_id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: CycleStatus;
  created_by: string;
  closed_at: string | null;
  created_at: string;
};

export type Expense = {
  id: string;
  room_id: string;
  cycle_id: string;
  title: string;
  amount: number;
  category_id: string;
  paid_by: string;
  expense_date: string;
  split_type: SplitType;
  description: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ExpenseSplit = {
  id: string;
  expense_id: string;
  user_id: string;
  share_amount: number;
  created_at: string;
};

export type Settlement = {
  id: string;
  room_id: string;
  cycle_id: string;
  from_user_id: string;
  to_user_id: string;
  suggested_amount: number;
  status: SettlementStatus;
  created_at: string;
};

export type SettlementPayment = {
  id: string;
  settlement_id: string;
  submitted_by: string;
  amount: number;
  payment_date: string;
  note: string | null;
  status: PaymentStatus;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
};

export type OpeningBalance = {
  id: string;
  room_id: string;
  cycle_id: string;
  user_id: string;
  amount: number;
  source_cycle_id: string;
  created_at: string;
};

export type InvitationPreview = {
  room_name: string;
  room_description: string | null;
  owner_name: string;
  member_count: number;
  max_members: number;
  expires_at: string;
  status: InvitationStatus;
  accepting: boolean;
};

export type Database = {
  public: {
    Tables: {
      profiles: TableDefinition<
        Profile,
        {
          id: string;
          full_name: string;
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        }
      >;
      rooms: TableDefinition<
        Room,
        {
          id?: string;
          name: string;
          description?: string | null;
          owner_id: string;
          max_members?: number;
          status?: RoomStatus;
          created_at?: string;
          updated_at?: string;
        }
      >;
      room_members: TableDefinition<
        RoomMember,
        {
          id?: string;
          room_id: string;
          user_id: string;
          role?: MemberRole;
          status?: MemberStatus;
          joined_at?: string;
          left_at?: string | null;
        }
      >;
      room_invitations: TableDefinition<
        RoomInvitation,
        {
          id?: string;
          room_id: string;
          token_hash: string;
          created_by: string;
          expires_at: string;
          max_uses?: number | null;
          use_count?: number;
          status?: InvitationStatus;
          created_at?: string;
        }
      >;
      expense_categories: TableDefinition<
        ExpenseCategory,
        {
          id?: string;
          name: string;
          icon?: string | null;
          is_system?: boolean;
          created_at?: string;
        }
      >;
      expense_cycles: TableDefinition<
        ExpenseCycle,
        {
          id?: string;
          room_id: string;
          name: string;
          start_date: string;
          end_date: string;
          status?: CycleStatus;
          created_by: string;
          closed_at?: string | null;
          created_at?: string;
        }
      >;
      expenses: TableDefinition<
        Expense,
        {
          id?: string;
          room_id: string;
          cycle_id: string;
          title: string;
          amount: number;
          category_id: string;
          paid_by: string;
          expense_date: string;
          split_type?: SplitType;
          description?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        }
      >;
      expense_splits: TableDefinition<
        ExpenseSplit,
        {
          id?: string;
          expense_id: string;
          user_id: string;
          share_amount: number;
          created_at?: string;
        }
      >;
      settlements: TableDefinition<
        Settlement,
        {
          id?: string;
          room_id: string;
          cycle_id: string;
          from_user_id: string;
          to_user_id: string;
          suggested_amount: number;
          status?: SettlementStatus;
          created_at?: string;
        }
      >;
      settlement_payments: TableDefinition<
        SettlementPayment,
        {
          id?: string;
          settlement_id: string;
          submitted_by: string;
          amount: number;
          payment_date?: string;
          note?: string | null;
          status?: PaymentStatus;
          confirmed_by?: string | null;
          confirmed_at?: string | null;
          created_at?: string;
        }
      >;
      opening_balances: TableDefinition<
        OpeningBalance,
        {
          id?: string;
          room_id: string;
          cycle_id: string;
          user_id: string;
          amount: number;
          source_cycle_id: string;
          created_at?: string;
        }
      >;
    };
    Views: Record<string, never>;
    Functions: {
      create_room: {
        Args: {
          p_name: string;
          p_description?: string | null;
          p_max_members?: number;
          p_cycle_name?: string | null;
          p_start_date?: string;
          p_end_date?: string;
        };
        Returns: string;
      };
      accept_invitation: {
        Args: { p_token: string };
        Returns: string;
      };
      create_expense_cycle: {
        Args: {
          p_room_id: string;
          p_name: string;
          p_start_date: string;
          p_end_date: string;
        };
        Returns: string;
      };
      close_expense_cycle: {
        Args: { p_cycle_id: string };
        Returns: string;
      };
      create_expense: {
        Args: {
          p_room_id: string;
          p_title: string;
          p_amount: string;
          p_category_id: string;
          p_paid_by: string;
          p_expense_date: string;
          p_split_type: SplitType;
          p_description?: string | null;
          p_splits?: Json;
        };
        Returns: string;
      };
      update_expense: {
        Args: {
          p_expense_id: string;
          p_title: string;
          p_amount: string;
          p_category_id: string;
          p_paid_by: string;
          p_expense_date: string;
          p_split_type: SplitType;
          p_description?: string | null;
          p_splits?: Json;
        };
        Returns: string;
      };
      delete_expense: {
        Args: { p_expense_id: string };
        Returns: string;
      };
      submit_settlement_payment: {
        Args: {
          p_room_id: string;
          p_cycle_id: string;
          p_from_user_id: string;
          p_to_user_id: string;
          p_amount: string;
          p_payment_date?: string;
          p_note?: string | null;
        };
        Returns: string;
      };
      confirm_settlement_payment: {
        Args: { p_payment_id: string };
        Returns: string;
      };
      reject_settlement_payment: {
        Args: { p_payment_id: string };
        Returns: string;
      };
      cycle_member_remaining: {
        Args: { p_cycle_id: string; p_user_id: string };
        Returns: number;
      };
      get_invitation_preview: {
        Args: { p_token: string };
        Returns: InvitationPreview[];
      };
      is_room_member: {
        Args: { p_room_id: string; p_user_id?: string };
        Returns: boolean;
      };
      is_room_owner: {
        Args: { p_room_id: string; p_user_id?: string };
        Returns: boolean;
      };
      shares_room_with: {
        Args: { p_user_id: string };
        Returns: boolean;
      };
      cycle_is_open: {
        Args: { p_cycle_id: string };
        Returns: boolean;
      };
    };
    Enums: {
      room_status: RoomStatus;
      member_role: MemberRole;
      member_status: MemberStatus;
      invitation_status: InvitationStatus;
      cycle_status: CycleStatus;
      split_type: SplitType;
      settlement_status: SettlementStatus;
      payment_status: PaymentStatus;
    };
    CompositeTypes: Record<string, never>;
  };
};
