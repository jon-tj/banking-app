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
          created: number
          group_id: string | null
          id: string
          name: string
          number: string
          owner: string | null
          pos: number
          type: string
        }
        ComputedFields: never
        Insert: {
          closed?: boolean | null
          created: number
          group_id?: string | null
          id: string
          name: string
          number: string
          owner?: string | null
          pos: number
          type: string
        }
        Update: {
          closed?: boolean | null
          created?: number
          group_id?: string | null
          id?: string
          name?: string
          number?: string
          owner?: string | null
          pos?: number
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_accounts_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bank_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_accounts_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_audit_log: {
        Row: {
          actor: string
          flag_id: string | null
          group_id: string | null
          id: string
          kind: string
          pos: number
          subject: string | null
          text: string | null
          ts: number
        }
        ComputedFields: never
        Insert: {
          actor: string
          flag_id?: string | null
          group_id?: string | null
          id: string
          kind: string
          pos: number
          subject?: string | null
          text?: string | null
          ts: number
        }
        Update: {
          actor?: string
          flag_id?: string | null
          group_id?: string | null
          id?: string
          kind?: string
          pos?: number
          subject?: string | null
          text?: string | null
          ts?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_audit_log_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_consents: {
        Row: {
          admin_id: string
          expires_at: number | null
          flag_id: string
          id: string
          pos: number
          reason: string | null
          state: string
          subject: string
          ts: number
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          expires_at?: number | null
          flag_id: string
          id: string
          pos: number
          reason?: string | null
          state: string
          subject: string
          ts: number
        }
        Update: {
          admin_id?: string
          expires_at?: number | null
          flag_id?: string
          id?: string
          pos?: number
          reason?: string | null
          state?: string
          subject?: string
          ts?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_consents_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_consents_flag_id_fkey"
            columns: ["flag_id"]
            isOneToOne: false
            referencedRelation: "bank_flags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_consents_subject_fkey"
            columns: ["subject"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_flag_notes: {
        Row: {
          by_user: string
          flag_id: string
          id: string
          note: string
          outcome: string | null
          pos: number
          state: string
          ts: number
        }
        ComputedFields: never
        Insert: {
          by_user: string
          flag_id: string
          id: string
          note: string
          outcome?: string | null
          pos: number
          state: string
          ts: number
        }
        Update: {
          by_user?: string
          flag_id?: string
          id?: string
          note?: string
          outcome?: string | null
          pos?: number
          state?: string
          ts?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_flag_notes_by_user_fkey"
            columns: ["by_user"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_flag_notes_flag_id_fkey"
            columns: ["flag_id"]
            isOneToOne: false
            referencedRelation: "bank_flags"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_flags: {
        Row: {
          id: string
          outcome: string | null
          pos: number
          reason: string
          reporter: string
          state: string
          ts: number
          tx_id: string
        }
        ComputedFields: never
        Insert: {
          id: string
          outcome?: string | null
          pos: number
          reason: string
          reporter: string
          state: string
          ts: number
          tx_id: string
        }
        Update: {
          id?: string
          outcome?: string | null
          pos?: number
          reason?: string
          reporter?: string
          state?: string
          ts?: number
          tx_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_flags_reporter_fkey"
            columns: ["reporter"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_flags_tx_id_fkey"
            columns: ["tx_id"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_groups: {
        Row: {
          created: number
          dissolved: number | null
          id: string
          name: string
          owner: string
          pos: number
          template: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created: number
          dissolved?: number | null
          id: string
          name: string
          owner: string
          pos: number
          template: string
          visibility: string
        }
        Update: {
          created?: number
          dissolved?: number | null
          id?: string
          name?: string
          owner?: string
          pos?: number
          template?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_groups_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_login_attempts: {
        Row: {
          email: string
          id: string
          note: string | null
          ok: boolean
          pos: number
          ts: number
        }
        ComputedFields: never
        Insert: {
          email: string
          id: string
          note?: string | null
          ok: boolean
          pos: number
          ts: number
        }
        Update: {
          email?: string
          id?: string
          note?: string | null
          ok?: boolean
          pos?: number
          ts?: number
        }
        Relationships: []
      }
      bank_memberships: {
        Row: {
          group_id: string
          id: string
          invited: number | null
          joined: number | null
          offer_mode: string | null
          offer_value: number | null
          pos: number
          role: string
          state: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          id: string
          invited?: number | null
          joined?: number | null
          offer_mode?: string | null
          offer_value?: number | null
          pos: number
          role: string
          state?: string | null
          user_id: string
        }
        Update: {
          group_id?: string
          id?: string
          invited?: number | null
          joined?: number | null
          offer_mode?: string | null
          offer_value?: number | null
          pos?: number
          role?: string
          state?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bank_memberships_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bank_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "bank_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_router_rules: {
        Row: {
          id: string
          mode: string
          pos: number
          router_id: string
          target: string
          value: number
        }
        ComputedFields: never
        Insert: {
          id: string
          mode: string
          pos: number
          router_id: string
          target: string
          value: number
        }
        Update: {
          id?: string
          mode?: string
          pos?: number
          router_id?: string
          target?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_router_rules_router_id_fkey"
            columns: ["router_id"]
            isOneToOne: false
            referencedRelation: "bank_routers"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_router_versions: {
        Row: {
          id: string
          n: number
          pos: number
          rest_id: string
          router_id: string
          rules: string
          scope: string
          ts: number
        }
        ComputedFields: never
        Insert: {
          id: string
          n: number
          pos: number
          rest_id: string
          router_id: string
          rules: string
          scope: string
          ts: number
        }
        Update: {
          id?: string
          n?: number
          pos?: number
          rest_id?: string
          router_id?: string
          rules?: string
          scope?: string
          ts?: number
        }
        Relationships: [
          {
            foreignKeyName: "bank_router_versions_rest_id_fkey"
            columns: ["rest_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_router_versions_router_id_fkey"
            columns: ["router_id"]
            isOneToOne: false
            referencedRelation: "bank_routers"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_routers: {
        Row: {
          group_id: string | null
          id: string
          number: string
          owner: string | null
          pos: number
          rest_id: string
          scope: string | null
        }
        ComputedFields: never
        Insert: {
          group_id?: string | null
          id: string
          number: string
          owner?: string | null
          pos: number
          rest_id: string
          scope?: string | null
        }
        Update: {
          group_id?: string | null
          id?: string
          number?: string
          owner?: string | null
          pos?: number
          rest_id?: string
          scope?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_routers_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "bank_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_routers_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_routers_rest_id_fkey"
            columns: ["rest_id"]
            isOneToOne: false
            referencedRelation: "bank_accounts"
            referencedColumns: ["id"]
          },
        ]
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
        Relationships: [
          {
            foreignKeyName: "bank_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
        ]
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
          actor: string
          amount: number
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
          ts: number
          type: string
          via: string | null
        }
        ComputedFields: never
        Insert: {
          actor: string
          amount: number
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
          ts: number
          type: string
          via?: string | null
        }
        Update: {
          actor?: string
          amount?: number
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
          ts?: number
          type?: string
          via?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bank_transactions_actor_fkey"
            columns: ["actor"]
            isOneToOne: false
            referencedRelation: "bank_users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bank_transactions_via_fkey"
            columns: ["via"]
            isOneToOne: false
            referencedRelation: "bank_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      bank_users: {
        Row: {
          blocked_until: number | null
          created: boolean | null
          email: string
          fails: number | null
          hash: string | null
          hue: number
          id: string
          name: string
          pos: number
          salt: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_until?: number | null
          created?: boolean | null
          email: string
          fails?: number | null
          hash?: string | null
          hue: number
          id: string
          name: string
          pos: number
          salt?: string | null
        }
        Update: {
          blocked_until?: number | null
          created?: boolean | null
          email?: string
          fails?: number | null
          hash?: string | null
          hue?: number
          id?: string
          name?: string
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
