export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      bank_accounts: {
        Row: {
          closed: boolean | null
          created: number | null
          group_id: string | null
          id: string
          name: string | null
          number: string | null
          owner: string | null
          pos: number
          type: string | null
        }
        ComputedFields: never
        Insert: {
          closed?: boolean | null
          created?: number | null
          group_id?: string | null
          id: string
          name?: string | null
          number?: string | null
          owner?: string | null
          pos: number
          type?: string | null
        }
        Update: {
          closed?: boolean | null
          created?: number | null
          group_id?: string | null
          id?: string
          name?: string | null
          number?: string | null
          owner?: string | null
          pos?: number
          type?: string | null
        }
        Relationships: []
      }
      bank_audit_log: {
        Row: {
          actor: string | null
          flag_id: string | null
          group_id: string | null
          id: string
          kind: string | null
          pos: number
          subject: string | null
          text: string | null
          ts: number | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          flag_id?: string | null
          group_id?: string | null
          id: string
          kind?: string | null
          pos: number
          subject?: string | null
          text?: string | null
          ts?: number | null
        }
        Update: {
          actor?: string | null
          flag_id?: string | null
          group_id?: string | null
          id?: string
          kind?: string | null
          pos?: number
          subject?: string | null
          text?: string | null
          ts?: number | null
        }
        Relationships: []
      }
      bank_consents: {
        Row: {
          admin_id: string | null
          expires_at: number | null
          flag_id: string | null
          id: string
          pos: number
          reason: string | null
          state: string | null
          subject: string | null
          ts: number | null
        }
        ComputedFields: never
        Insert: {
          admin_id?: string | null
          expires_at?: number | null
          flag_id?: string | null
          id: string
          pos: number
          reason?: string | null
          state?: string | null
          subject?: string | null
          ts?: number | null
        }
        Update: {
          admin_id?: string | null
          expires_at?: number | null
          flag_id?: string | null
          id?: string
          pos?: number
          reason?: string | null
          state?: string | null
          subject?: string | null
          ts?: number | null
        }
        Relationships: []
      }
      bank_flag_notes: {
        Row: {
          by_user: string | null
          flag_id: string | null
          id: string
          note: string | null
          outcome: string | null
          pos: number
          state: string | null
          ts: number | null
        }
        ComputedFields: never
        Insert: {
          by_user?: string | null
          flag_id?: string | null
          id: string
          note?: string | null
          outcome?: string | null
          pos: number
          state?: string | null
          ts?: number | null
        }
        Update: {
          by_user?: string | null
          flag_id?: string | null
          id?: string
          note?: string | null
          outcome?: string | null
          pos?: number
          state?: string | null
          ts?: number | null
        }
        Relationships: []
      }
      bank_flags: {
        Row: {
          id: string
          outcome: string | null
          pos: number
          reason: string | null
          reporter: string | null
          state: string | null
          ts: number | null
          tx_id: string | null
        }
        ComputedFields: never
        Insert: {
          id: string
          outcome?: string | null
          pos: number
          reason?: string | null
          reporter?: string | null
          state?: string | null
          ts?: number | null
          tx_id?: string | null
        }
        Update: {
          id?: string
          outcome?: string | null
          pos?: number
          reason?: string | null
          reporter?: string | null
          state?: string | null
          ts?: number | null
          tx_id?: string | null
        }
        Relationships: []
      }
      bank_groups: {
        Row: {
          created: number | null
          dissolved: number | null
          id: string
          name: string | null
          owner: string | null
          pos: number
          template: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          created?: number | null
          dissolved?: number | null
          id: string
          name?: string | null
          owner?: string | null
          pos: number
          template?: string | null
          visibility?: string | null
        }
        Update: {
          created?: number | null
          dissolved?: number | null
          id?: string
          name?: string | null
          owner?: string | null
          pos?: number
          template?: string | null
          visibility?: string | null
        }
        Relationships: []
      }
      bank_login_attempts: {
        Row: {
          email: string | null
          id: string
          note: string | null
          ok: boolean | null
          pos: number
          ts: number | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          id: string
          note?: string | null
          ok?: boolean | null
          pos: number
          ts?: number | null
        }
        Update: {
          email?: string | null
          id?: string
          note?: string | null
          ok?: boolean | null
          pos?: number
          ts?: number | null
        }
        Relationships: []
      }
      bank_memberships: {
        Row: {
          group_id: string | null
          id: string
          invited: number | null
          joined: number | null
          offer_mode: string | null
          offer_value: number | null
          pos: number
          role: string | null
          state: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          group_id?: string | null
          id: string
          invited?: number | null
          joined?: number | null
          offer_mode?: string | null
          offer_value?: number | null
          pos: number
          role?: string | null
          state?: string | null
          user_id?: string | null
        }
        Update: {
          group_id?: string | null
          id?: string
          invited?: number | null
          joined?: number | null
          offer_mode?: string | null
          offer_value?: number | null
          pos?: number
          role?: string | null
          state?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      bank_roles: {
        Row: {
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: string
        }
        Update: {
          role?: string
          user_id?: string
        }
        Relationships: []
      }
      bank_router_rules: {
        Row: {
          id: string
          mode: string | null
          pos: number
          router_id: string | null
          target: string | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          id: string
          mode?: string | null
          pos: number
          router_id?: string | null
          target?: string | null
          value?: number | null
        }
        Update: {
          id?: string
          mode?: string | null
          pos?: number
          router_id?: string | null
          target?: string | null
          value?: number | null
        }
        Relationships: []
      }
      bank_router_versions: {
        Row: {
          id: string
          n: number | null
          pos: number
          rest_id: string | null
          router_id: string | null
          rules: string | null
          scope: string | null
          ts: number | null
        }
        ComputedFields: never
        Insert: {
          id: string
          n?: number | null
          pos: number
          rest_id?: string | null
          router_id?: string | null
          rules?: string | null
          scope?: string | null
          ts?: number | null
        }
        Update: {
          id?: string
          n?: number | null
          pos?: number
          rest_id?: string | null
          router_id?: string | null
          rules?: string | null
          scope?: string | null
          ts?: number | null
        }
        Relationships: []
      }
      bank_routers: {
        Row: {
          group_id: string | null
          id: string
          number: string | null
          owner: string | null
          pos: number
          rest_id: string | null
          scope: string | null
        }
        ComputedFields: never
        Insert: {
          group_id?: string | null
          id: string
          number?: string | null
          owner?: string | null
          pos: number
          rest_id?: string | null
          scope?: string | null
        }
        Update: {
          group_id?: string | null
          id?: string
          number?: string | null
          owner?: string | null
          pos?: number
          rest_id?: string | null
          scope?: string | null
        }
        Relationships: []
      }
      bank_sessions: {
        Row: {
          created_at: string
          last_seen: number
          token_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_seen: number
          token_hash: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_seen?: number
          token_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      bank_state: {
        Row: {
          data: NonNullable<Json>
          id: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id: number
          updated_at?: string
          version?: number
        }
        Update: {
          data?: NonNullable<Json>
          id?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      bank_transactions: {
        Row: {
          actor: string | null
          amount: number | null
          category: string | null
          from_id: string | null
          id: string
          memo: string | null
          payee: string | null
          payer: string | null
          pos: number
          reference: string | null
          router_version: number | null
          salary: boolean | null
          to_id: string | null
          ts: number | null
          type: string | null
          via: string | null
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          amount?: number | null
          category?: string | null
          from_id?: string | null
          id: string
          memo?: string | null
          payee?: string | null
          payer?: string | null
          pos: number
          reference?: string | null
          router_version?: number | null
          salary?: boolean | null
          to_id?: string | null
          ts?: number | null
          type?: string | null
          via?: string | null
        }
        Update: {
          actor?: string | null
          amount?: number | null
          category?: string | null
          from_id?: string | null
          id?: string
          memo?: string | null
          payee?: string | null
          payer?: string | null
          pos?: number
          reference?: string | null
          router_version?: number | null
          salary?: boolean | null
          to_id?: string | null
          ts?: number | null
          type?: string | null
          via?: string | null
        }
        Relationships: []
      }
      bank_users: {
        Row: {
          blocked_until: number | null
          created: boolean | null
          email: string | null
          fails: number | null
          hash: string | null
          hue: number | null
          id: string
          name: string | null
          pos: number
          salt: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_until?: number | null
          created?: boolean | null
          email?: string | null
          fails?: number | null
          hash?: string | null
          hue?: number | null
          id: string
          name?: string | null
          pos: number
          salt?: string | null
        }
        Update: {
          blocked_until?: number | null
          created?: boolean | null
          email?: string | null
          fails?: number | null
          hash?: string | null
          hue?: number | null
          id?: string
          name?: string | null
          pos?: number
          salt?: string | null
        }
        Relationships: []
      }
      bank_version: {
        Row: {
          id: number
          seq: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          id: number
          seq?: number
          updated_at?: string
          version?: number
        }
        Update: {
          id?: number
          seq?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      bank_apply: {
        Args: { changes: Json; expected: number; seq_in: number }
        Returns: boolean
      }
      bank_load: { Args: Record<PropertyKey, never>; Returns: Json }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
